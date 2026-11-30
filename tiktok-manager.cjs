'use strict';
const { startTikTokLiveBridge } = require('./tiktok-live-bridge.cjs');

function createTikTokManager({ relayUrl, producerToken, audioTts, audioBaseUrl, source = 'vps', maxUsers = 20, log = console } = {}) {
  const bridges = new Map();
  const normalize = value => String(value || '').trim().replace(/^@/, '').toLowerCase();
  const ensure = username => {
    const accountId = normalize(username);
    if (!accountId) return false;
    if (bridges.has(accountId)) { log.log(`[TikTok manager] reuse connector @${accountId}; monitor joined existing stream`); return true; }
    if (bridges.size >= maxUsers) { log.warn(`[TikTok manager] limit ${maxUsers} reached; cannot subscribe @${accountId}`); return false; }
    try {
      const bridge = startTikTokLiveBridge({ username: accountId, accountId, relayUrl, producerToken, audioTts, audioBaseUrl, source, producerId: `${source}-${accountId}`, log });
      bridges.set(accountId, bridge);
      log.log(`[TikTok manager] subscribed @${accountId} (${bridges.size}/${maxUsers})`);
      return true;
    } catch (error) { log.error(`[TikTok manager] failed @${accountId}:`, error.message); return false; }
  };
  const remove = async username => { const accountId = normalize(username); const bridge = bridges.get(accountId); if (bridge) { bridges.delete(accountId); await bridge.stop(); } };
  const stopAll = async () => { for (const [accountId, bridge] of bridges) { await bridge.stop(); log.log(`[TikTok manager] stopped @${accountId}`); } bridges.clear(); };
  return { ensure, remove, stopAll, list: () => [...bridges.keys()] };
}
module.exports = { createTikTokManager };
