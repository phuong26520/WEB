#!/usr/bin/env node
const endpoint = process.argv[2] || 'wss://henkeo.net/live/ws';
const accountId = process.argv[3] || 'live_account_001';
const token = process.argv[4] || '';

console.log('Testing:', endpoint);
if (!token) console.warn('WARN: missing device token; connection can open but auth will fail.');
const ws = new WebSocket(endpoint);
const timeout = setTimeout(() => { console.error('FAIL: timeout waiting for server'); process.exit(2); }, 10000);
ws.addEventListener('open', () => {
  console.log('PASS: WebSocket connected');
  ws.send(JSON.stringify({ type: 'auth', role: 'device', account_id: accountId, token }));
});
ws.addEventListener('message', event => {
  console.log('SERVER:', event.data);
  try {
    const message = JSON.parse(event.data);
    if (message.type === 'ready') { clearTimeout(timeout); console.log('PASS: token accepted'); ws.close(); process.exit(0); }
    if (message.type === 'error') { clearTimeout(timeout); console.error('FAIL: server rejected token:', message.message); ws.close(); process.exit(3); }
  } catch { /* keep waiting */ }
});
ws.addEventListener('error', () => { clearTimeout(timeout); console.error('FAIL: cannot connect to WebSocket'); process.exit(4); });
ws.addEventListener('close', event => { if (!event.wasClean) { clearTimeout(timeout); console.error('FAIL: socket closed unexpectedly'); process.exit(5); } });
