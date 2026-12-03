'use strict';

// Session ID format:  "WABOT1:" + base64( gzip( JSON { "<auth file name>": "<file contents>" } ) )
// Dependency-free on purpose so it can be tested and reused anywhere.

const zlib = require('zlib');

const PREFIX = 'WABOT1:';

function decodeSessionId(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Session ID is empty');
  const body = raw.startsWith(PREFIX) ? raw.slice(PREFIX.length) : raw;

  let files;
  try {
    const json = zlib.gunzipSync(Buffer.from(body, 'base64')).toString('utf8');
    files = JSON.parse(json);
  } catch (e) {
    throw new Error('Session ID is not valid (could not decode it)');
  }
  if (!files || typeof files !== 'object' || Array.isArray(files)) {
    throw new Error('Session ID is not valid (unexpected content)');
  }
  if (!files['creds.json']) throw new Error('Session ID is missing creds.json');

  const out = {};
  for (const [name, value] of Object.entries(files)) {
    out[name] = typeof value === 'string' ? value : JSON.stringify(value);
  }
  return out;
}

function encodeSessionId(filesMap) {
  const obj = filesMap instanceof Map ? Object.fromEntries(filesMap) : filesMap;
  return PREFIX + zlib.gzipSync(Buffer.from(JSON.stringify(obj), 'utf8')).toString('base64');
}

module.exports = { decodeSessionId, encodeSessionId, PREFIX };
