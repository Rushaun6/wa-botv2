'use strict';

// Baileys auth state stored in Supabase (table wb_auth) instead of on disk.
// Each row = one auth "file" (creds.json, session-xxx.json, pre-key-N.json ...), so the
// session survives redeploys and can move between Railway accounts: just reuse the same Supabase.

const { initAuthCreds, BufferJSON, proto } = require('./baileys');
const { decodeSessionId } = require('./session');
const { log } = require('./config');

const fixName = (f) => f.replace(/\//g, '__').replace(/:/g, '-');
const chunk = (arr, n) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

async function loadRows(client) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('wb_auth').select('key,value').range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return new Map(rows.map((r) => [r.key, r.value]));
}

async function upsertRows(client, rows) {
  for (const part of chunk(rows, 100)) {
    const { error } = await client.from('wb_auth').upsert(part, { onConflict: 'key' });
    if (error) throw error;
  }
}

async function deleteKeys(client, keys) {
  for (const part of chunk(keys, 100)) {
    const { error } = await client.from('wb_auth').delete().in('key', part);
    if (error) throw error;
  }
}

async function hasStoredCreds(client) {
  const { data, error } = await client.from('wb_auth').select('key').eq('key', 'creds.json').maybeSingle();
  if (error) throw error;
  return !!data;
}

// Writes a decoded session ID into Supabase. Used once, when Supabase has no session yet.
async function importSessionId(client, sessionId) {
  const files = decodeSessionId(sessionId);
  const rows = Object.entries(files).map(([key, value]) => ({ key, value }));
  await upsertRows(client, rows);
  return rows.length;
}

async function useSupabaseAuthState(client) {
  const cache = await loadRows(client);
  let chain = Promise.resolve();
  const enqueue = (fn) => {
    chain = chain.then(fn).catch((e) => log.error('Auth write failed: ' + e.message));
    return chain;
  };

  const parse = (str) => JSON.parse(str, BufferJSON.reviver);
  const stringify = (obj) => JSON.stringify(obj, BufferJSON.replacer);

  const credsStr = cache.get('creds.json');
  const creds = credsStr ? parse(credsStr) : initAuthCreds();

  const state = {
    creds,
    keys: {
      get: async (type, ids) => {
        const data = {};
        for (const id of ids) {
          const str = cache.get(fixName(type + '-' + id + '.json'));
          if (!str) continue;
          let value = parse(str);
          if (type === 'app-state-sync-key' && value) {
            value = proto.Message.AppStateSyncKeyData.fromObject(value);
          }
          data[id] = value;
        }
        return data;
      },
      set: async (data) => {
        const upserts = [];
        const removals = [];
        for (const category of Object.keys(data)) {
          for (const id of Object.keys(data[category])) {
            const name = fixName(category + '-' + id + '.json');
            const value = data[category][id];
            if (value) {
              const str = stringify(value);
              cache.set(name, str);
              upserts.push({ key: name, value: str });
            } else {
              cache.delete(name);
              removals.push(name);
            }
          }
        }
        await enqueue(async () => {
          if (upserts.length) await upsertRows(client, upserts);
          if (removals.length) await deleteKeys(client, removals);
        });
      },
    },
  };

  const saveCreds = async () => {
    const str = stringify(state.creds);
    cache.set('creds.json', str);
    await enqueue(() => upsertRows(client, [{ key: 'creds.json', value: str }]));
  };

  // Wipe the stored session (used after a logout) and start from fresh credentials.
  const clear = async () => {
    const keys = Array.from(cache.keys());
    cache.clear();
    await enqueue(() => deleteKeys(client, keys));
    Object.assign(state.creds, initAuthCreds());
  };

  return { state, saveCreds, clear };
}

module.exports = { useSupabaseAuthState, importSessionId, hasStoredCreds };
