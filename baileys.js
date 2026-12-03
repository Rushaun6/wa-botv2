'use strict';

// One place that imports Baileys, so the rest of the code never cares how it is exported.
const mod = require('@whiskeysockets/baileys');

const makeWASocket = mod.default && typeof mod.default === 'function' ? mod.default : mod.makeWASocket || mod;

module.exports = {
  makeWASocket,
  DisconnectReason: mod.DisconnectReason,
  fetchLatestBaileysVersion: mod.fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore: mod.makeCacheableSignalKeyStore,
  Browsers: mod.Browsers,
  initAuthCreds: mod.initAuthCreds,
  BufferJSON: mod.BufferJSON,
  proto: mod.proto,
  extractMessageContent: mod.extractMessageContent,
  getContentType: mod.getContentType,
};
