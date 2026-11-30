(() => {
  const $ = id => document.getElementById(id);
  const url = { value: `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/live/ws` }, account = $('account'), hostName = $('hostName');
  let socket = null, eventCount = 0;
  const state = { events: [], logs: [] };
  const timestamp = () => new Date().toLocaleTimeString('vi-VN');
  const addLog = text => { state.logs.push(`${timestamp()}  ${text}`); state.logs = state.logs.slice(-80); $('logs').textContent = state.logs.join('\n'); $('logs').classList.remove('empty'); };
  const addEvent = text => { state.events.push(`${timestamp()}  ${text}`); state.events = state.events.slice(-100); eventCount++; $('eventCount').textContent = eventCount; $('events').textContent = state.events.join('\n'); $('events').classList.remove('empty'); $('lastEvent').textContent = text; };
  const setRelay = (on, text) => { $('relayBadge').textContent = on ? '● Đã kết nối' : '● Chưa kết nối'; $('relayBadge').className = `badge ${on ? 'on' : 'off'}`; $('connectionText').textContent = text; $('connect').disabled = on; $('disconnect').disabled = !on; };
  const connect = () => {
    $('error').hidden = true; setRelay(false, 'Đang kết nối...'); addLog(`Đang kết nối ${url.value.trim()} | account: ${account.value.trim()}`);
    try { socket = new WebSocket(url.value.trim()); } catch (error) { addLog(`LỖI URL: ${error.message}`); $('error').textContent = `LỖI URL: ${error.message}`; $('error').hidden = false; return; }
    socket.onopen = () => { addLog('WebSocket connected • đang xác thực token'); socket.send(JSON.stringify({ type: 'auth', role: 'monitor', subscribe_username: account.value.trim() })); };
    socket.onmessage = event => { try { handle(JSON.parse(event.data)); } catch (error) { addLog(`LỖI JSON: ${error.message}`); } };
    socket.onerror = () => { addLog('LỖI KẾT NỐI: trình duyệt không nhận được WebSocket 101'); $('error').textContent = 'Không kết nối được WebSocket. Kiểm tra URL, HTTPS/Nginx và server.'; $('error').hidden = false; };
    socket.onclose = event => { addLog(`Socket đóng [code ${event.code}] ${event.reason || ''}`); setRelay(false, 'Đã ngắt kết nối'); socket = null; };
  };
  const handle = message => {
    if (message.type === 'ready') { setRelay(true, 'Đã xác thực'); addLog(`Xác thực thành công: ${message.account_id}`); return; }
    if (message.type === 'error') { addLog(`LỖI SERVER: ${message.message}`); $('error').textContent = `LỖI SERVER: ${message.message}`; $('error').hidden = false; return; }
    if (message.type === 'live_state') { const d = message.data || {}; $('liveState').textContent = d.state === 'blocked' ? 'Bị TikTok chặn thiết bị' : d.state || 'Chưa xác định'; $('livePhase').textContent = `Phase: ${d.phase || '--'}${d.error ? ` • ${d.error}` : ''}`; $('viewerCount').textContent = Number(d.viewer_count) > 0 ? Number(d.viewer_count).toLocaleString('vi-VN') : '--'; $('roomId').textContent = `Room: ${d.room_id || '--'}`; addEvent(`LIVE: ${d.state || '--'} | người xem: ${Number(d.viewer_count) > 0 ? Number(d.viewer_count).toLocaleString('vi-VN') : '--'} | room: ${d.room_id || '--'}${d.error ? ` | ${d.error}` : ''}`); return; }
    if (message.type === 'event') { const d = message.data || {}; const iconText = Array.isArray(d.emote_ids) && d.emote_ids.length ? ` [${d.emote_ids.map(() => 'icon').join(', ')}]` : ''; addEvent(`${String(d.event || 'EVENT').toUpperCase()}: ${d.message || d.tts_text || JSON.stringify(d)}${iconText}`); if (d.event === 'chat' && Array.isArray(d.emote_urls) && d.emote_urls.length) { $('giftIcon').src = d.emote_urls[0]; $('giftLabel').textContent = 'Icon chat LIVE'; $('giftPreview').hidden = false; } if (d.event === 'gift' && d.gift_icon_url) { $('giftIcon').src = d.gift_icon_url; $('giftLabel').textContent = d.gift_name || 'Món quà LIVE'; $('giftPreview').hidden = false; } if (socket) socket.send(JSON.stringify({ type: 'ack', event_id: d.event_id })); }
  };
  const sendCustom = () => { if (!socket || socket.readyState !== WebSocket.OPEN) { addLog('Không gửi được: monitor chưa kết nối'); return; } const input = $('customMessage'); const text = input.value.trim(); if (!text) return; socket.send(JSON.stringify({ type: 'quick_action', account_id: account.value.trim(), text })); addLog(`Đã gửi tới Android: ${text}`); input.value = ''; };
  $('sendCustom').onclick = sendCustom;
  $('customMessage').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); sendCustom(); } });
  document.querySelectorAll('[data-quick]').forEach(button => button.onclick = () => { if (!socket || socket.readyState !== WebSocket.OPEN) { addLog('Không gửi được quick action: monitor chưa kết nối'); return; } let text = button.dataset.quick; const owner = hostName.value.trim() || 'Dorami'; text = text.replaceAll('Dorami', owner); socket.send(JSON.stringify({ type: 'quick_action', account_id: account.value.trim(), text })); addLog(`Đã gửi tới Android: ${text}`); });
  $('connect').onclick = connect;
  $('disconnect').onclick = () => { if (socket) socket.close(1000, 'user stop'); setRelay(false, 'Đã dừng'); addLog('Người dùng đã ngắt kết nối'); };
  $('clear').onclick = () => { state.events = []; state.logs = []; eventCount = 0; $('eventCount').textContent = '0'; $('events').textContent = 'Chưa nhận event LIVE'; $('events').className = 'log empty'; $('logs').textContent = 'Chưa có nhật ký'; $('logs').className = 'log empty'; $('liveState').textContent = 'Chưa xác định'; $('viewerCount').textContent = '--'; $('roomId').textContent = 'Room: --'; };
})();
