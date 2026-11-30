'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { startTikTokLiveBridge } = require('./tiktok-live-bridge.cjs');

const configPath = process.env.LIVE_EXE_CONFIG || path.join(process.cwd(), 'live-exe-config.json');
const readConfig = () => {
  try { return JSON.parse(fs.readFileSync(configPath, 'utf8')); }
  catch { return {}; }
};
const config = readConfig();
const normalize = value => String(value || '').trim().replace(/^@/, '').toLowerCase();
const account = normalize(process.env.TIKTOK_USERNAME || config.account);
const relayUrl = String(process.env.LIVE_RELAY_URL || config.relay_url || 'wss://henkeo.net/live/ws').trim();
const producerToken = String(process.env.LIVE_PRODUCER_TOKEN || config.producer_token || '').trim();
const producerId = String(config.producer_id || process.env.LIVE_PRODUCER_ID || `exe-${crypto.randomUUID()}`).trim();
const hostName = String(process.env.LIVE_HOST_NAME || config.host_name || '').trim();

if (!account || !producerToken) {
  console.error('EXE_CONFIG_ERROR: cần account và producer_token trong live-exe-config.json hoặc biến môi trường');
  process.exit(2);
}

console.log(`[LIVE EXE] account=@${account} host=${hostName || '(chưa đặt)'} relay=${relayUrl}`);
console.log('[LIVE EXE] mode=TikTok connector only; TTS/audio xử lý trên VPS');

let bridge;
try {
  bridge = startTikTokLiveBridge({
    username: account,
    accountId: account,
    relayUrl,
    producerToken,
    audioTts: null,
    source: 'exe',
    producerId,
    log: console
  });
} catch (error) {
  console.error(`EXE_START_FAILED: ${error.message}`);
  process.exit(1);
}

const stop = async signal => {
  console.log(`[LIVE EXE] stopping signal=${signal}`);
  await bridge.stop();
  process.exit(0);
};
process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop('SIGTERM'));
