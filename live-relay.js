const crypto = require('node:crypto');

function frame(text) {
  const payload = Buffer.from(text);
  if (payload.length < 126) return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  if (payload.length < 65536) { const h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(payload.length, 2); return Buffer.concat([h, payload]); }
  const h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(payload.length), 2); return Buffer.concat([h, payload]);
}

function createLiveRelay({ producerToken, deviceToken, maxRecent = 100, onMonitorSubscribe = () => {}, onProducerTakeover = () => {}, onQuickAction = async (_accountId, text) => ({}) } = {}) {
  const clients = new Set();
  const producerLeases = new Map();
  const recent = [];
  const liveStates = new Map();
  const send = (client, value) => { if (!client.closed) client.socket.write(frame(JSON.stringify(value))); };
  const remember = event => { recent.push(event); while (recent.length > maxRecent) recent.shift(); };
  const broadcast = event => { remember(event); for (const client of clients) if ((client.role === 'device' || client.role === 'monitor') && client.accountId === event.account_id) send(client, { type: 'event', data: event }); };
  const authenticate = (client, message) => {
    const token = message.role === 'producer' ? producerToken : deviceToken;
    const monitor = message.role === 'monitor';
    if (monitor && message.subscribe_username) { client.role = 'monitor'; client.accountId = String(message.subscribe_username).replace(/^@/, '').trim(); client.ttsVps = message.tts_vps !== false; if (!client.accountId) return false; send(client, { type: 'ready', role: 'monitor', account_id: client.accountId, tts_vps: client.ttsVps }); for (const producer of clients) if (producer.role === 'producer' && producer.accountId === client.accountId) send(producer, { type: 'audio_mode', account_id: client.accountId, tts_vps: client.ttsVps }); onMonitorSubscribe(client.accountId); const state = liveStates.get(client.accountId); if (state) send(client, { type: 'live_state', data: state }); return true; }
    if ((!monitor && message.role !== 'producer' && (!token || message.token !== token)) || !['producer', 'device', 'monitor'].includes(message.role) || !message.account_id) return false;
    client.role = message.role; client.accountId = String(message.account_id).replace(/^@/, '').trim(); client.ttsVps = message.tts_vps !== false;
    if (client.role === 'producer') {
      client.source = message.source === 'exe' ? 'exe' : 'vps';
      client.ttsVps = message.tts_vps !== false;
      client.producerId = String(message.producer_id || `${client.source}-${client.accountId}`);
      const existing = producerLeases.get(client.accountId);
      if (existing && existing !== client) {
        if (client.source !== 'exe') { send(client, { type: 'error', code: 'PRODUCER_ALREADY_ACTIVE', message: 'Another producer is active for this account' }); return false; }
        try { onProducerTakeover(client.accountId, existing.source || 'vps'); } catch {}
        try { existing.socket.end(); } catch {}
      }
      producerLeases.set(client.accountId, client);
    }
    send(client, { type: 'ready', role: client.role, account_id: client.accountId });
    if (client.role === 'device' || client.role === 'monitor') {
      const state = liveStates.get(client.accountId);
      if (state) send(client, { type: 'live_state', data: state });
      for (const event of recent.filter(item => item.account_id === client.accountId).slice(-20)) send(client, { type: 'event', data: event });
    }
    return true;
  };
  const onUpgrade = (req, socket) => {
    if (new URL(req.url, 'http://localhost').pathname !== '/live/ws' || req.headers.upgrade?.toLowerCase() !== 'websocket') return false;
    const key = req.headers['sec-websocket-key'];
    if (!key) { socket.destroy(); return true; }
    const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
    const client = { socket, role: null, accountId: null, closed: false, buffer: Buffer.alloc(0) }; clients.add(client);
    const close = () => { if (!client.closed) { client.closed = true; clients.delete(client); if (producerLeases.get(client.accountId) === client) producerLeases.delete(client.accountId); } };
    socket.on('close', close); socket.on('error', close);
    socket.on('data', chunk => {
      client.buffer = Buffer.concat([client.buffer, chunk]);
      while (client.buffer.length >= 2) {
        const second = client.buffer[1]; let length = second & 127; let offset = 2;
        if (length === 126) { if (client.buffer.length < 4) return; length = client.buffer.readUInt16BE(2); offset = 4; }
        else if (length === 127) { close(); socket.destroy(); return; }
        const masked = Boolean(second & 128); const size = offset + (masked ? 4 : 0) + length;
        if (client.buffer.length < size) return;
        const opcode = client.buffer[0] & 15; let payload = client.buffer.subarray(offset, size); client.buffer = client.buffer.subarray(size);
        if (opcode === 8) { socket.end(); return; } if (opcode === 9) { socket.write(Buffer.from([0x8a, 0])); continue; } if (opcode !== 1 || !masked) continue;
        const mask = payload.subarray(0, 4); payload = Buffer.from(payload.subarray(4).map((byte, i) => byte ^ mask[i % 4]));
        let message; try { message = JSON.parse(payload.toString('utf8')); } catch { send(client, { type: 'error', message: 'Invalid JSON' }); continue; }
        if (message.type === 'auth') { if (!authenticate(client, message)) { send(client, { type: 'error', message: 'Authentication failed' }); socket.end(); return; } }
        else if ((message.type === 'event' || message.type === 'live_state') && client.role === 'producer' && message.data?.account_id === client.accountId) {
            const event = { ...message.data, source: client.source || 'vps', producer_id: client.producerId || '', event_id: message.data.event_id || crypto.randomUUID(), created_at: message.data.created_at || new Date().toISOString() };
          event.tts_vps = client.ttsVps !== false;
          if (message.type === 'live_state') liveStates.set(event.account_id, event);
          for (const device of clients) if ((device.role === 'device' || device.role === 'monitor') && device.accountId === event.account_id) send(device, { type: message.type, data: event });
          send(client, { type: 'ack', event_id: event.event_id });
        } else if (message.type === 'ack' && (client.role === 'device' || client.role === 'monitor')) { /* accepted */ }
        else if (message.type === 'quick_action' && (client.role === 'monitor' || client.role === 'device') && message.account_id === client.accountId && typeof message.text === 'string' && message.text.trim()) {
          const accountId = client.accountId; const text = message.text.trim();
          console.log(`[LIVE AUDIO] QUICK_REQUEST account=${accountId} text=${JSON.stringify(text)}`);
          Promise.resolve(onQuickAction(accountId, text)).then(audio => {
            console.log(`[LIVE AUDIO] AUDIO_CREATED account=${accountId} url=${audio?.audio_url || 'NONE'}`);
            const command = { account_id: accountId, event: 'quick_action', message: text, tts_text: text, audio_url: audio?.audio_url, created_at: new Date().toISOString() };
            for (const device of clients) if (device !== client && (device.role === 'device' || device.role === 'monitor') && device.accountId === accountId) send(device, { type: 'quick_action', data: command });
            console.log(`[LIVE AUDIO] QUICK_SENT_WITH_AUDIO account=${accountId} hasAudio=${Boolean(audio?.audio_url)}`);
            send(client, { type: 'quick_ack', ok: true, audio_url: audio?.audio_url });
          }).catch(error => { console.error(`[LIVE AUDIO] QUICK_FAILED account=${accountId}: ${error.message}`); send(client, { type: 'quick_ack', ok: false, error: error.message }); });
        }
      }
    });
    return true;
  };
  const heartbeat = setInterval(() => { for (const client of clients) if (!client.closed) client.socket.write(Buffer.from([0x89, 0])); }, 25000); heartbeat.unref();
  return { onUpgrade, close: () => clearInterval(heartbeat), getClientCount: () => clients.size };
}

module.exports = { createLiveRelay };
