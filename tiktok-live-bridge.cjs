'use strict';

const fs = require('node:fs');
const path = require('node:path');
const WebSocket = globalThis.WebSocket;

function startTikTokLiveBridge({ username, accountId, relayUrl, producerToken, audioTts, audioBaseUrl = 'https://henkeo.net', source = 'vps', producerId = '', log = console }) {
  let TikTokLiveConnection;
  let WebcastEvent;
  let ControlEvent;
  let connection;
  let relay;
  let relayReady = false;
  let stopping = false;
  let reconnectTimer;
  let lastLiveState = { state: 'checking', viewer_count: null };
  let ttsVps = true;
  const DIRECT_TTS_EVENTS = new Set(['chat', 'follow', 'gift', 'member', 'social_join', 'share']);
  const likes = new Map(), donors = new Set(), ranks = new Map(), speechNames = new Map();
  const identity = user => String(user?.userId || user?.uniqueId || user?.nickname || '').trim();
  const chatUsername = user => String(user?.uniqueId || user?.unique_id || user?.username || user?.userName || user?.user_name || '').trim().replace(/^@/, '').toLowerCase();
  const bannedTermsPath = path.join(process.cwd(), 'data', 'live-banned-terms.json');
  let bannedTerms = { words: [], phrases: [], leet: [] };
  try { bannedTerms = JSON.parse(fs.readFileSync(bannedTermsPath, 'utf8')); }
  catch (error) { console.error('BANNED_TERMS_LOAD_FAILED', error.message); }
  const normalizeBannedText = value => String(value || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  const containsBannedTerm = value => {
    const normalized = normalizeBannedText(value);
    if (!normalized) return false;
    const tokens = new Set(normalized.split(' '));
    const hasWord = (bannedTerms.words || []).map(normalizeBannedText).some(term => {
      if (!term) return false;
      if (term.includes(' ')) return normalized === term || normalized.includes(` ${term} `) || normalized.startsWith(`${term} `) || normalized.endsWith(` ${term}`);
      return tokens.has(term);
    });
    const hasPhrase = (bannedTerms.phrases || []).map(normalizeBannedText).some(term => term && normalized.includes(term));
    const hasLeet = (bannedTerms.leet || []).map(normalizeBannedText).some(term => term && normalized.includes(term));
    return hasWord || hasPhrase || hasLeet;
  };
  const speechCachePath = path.join(process.cwd(), 'data', 'live-speech-names.json');
  let persistedSpeechNames = {};
  try { persistedSpeechNames = JSON.parse(fs.readFileSync(speechCachePath, 'utf8')); } catch {}
  const knownSpeechNames = new Map([['DORAMI', 'Đô ra mi'], ['PHUONG', 'Phương'], ['NGUYEN', 'Nguyễn'], ['THAI NGHIEM TUC', 'Thái Nghiêm Túc']]);
  const giftNameMap = new Map([['ROSE', 'hoa hồng'], ['TIKTOK UNIVERSE', 'vũ trụ TikTok'], ['FINGER HEART', 'trái tim ngón tay'], ['HEART ME', 'trái tim'], ['DOLPHIN', 'cá heo']]);
  const normalizeGiftKey = value => String(value || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const normalizeGiftName = (raw, giftId) => { const original = String(raw || '').trim(); const idKey = String(giftId || '').trim(); const byId = idKey ? ({'5655': 'hoa hồng'}[idKey]) : null; const mapped = byId || giftNameMap.get(normalizeGiftKey(original)); return { original, normalized: mapped || (original && /[À-ỹ]/.test(original) ? original : 'món quà') }; };
  const speechName = raw => {
    const original = String(raw || '').trim().replace(/^@+/, '');
    if (!original || containsBannedTerm(original)) { if (original) say('USERNAME_BLOCKED', JSON.stringify({ original })); return 'một người xem'; }
    const key = original.toUpperCase().replace(/[0-9]+\s*$/, '').trim();
    if (key === 'DORAMI') { speechNames.set(key, 'Đô ra mi'); persistedSpeechNames[key] = 'Đô ra mi'; return 'Đô ra mi'; }
    if (speechNames.has(key)) return speechNames.get(key);
    let value = persistedSpeechNames[key] || knownSpeechNames.get(key) || original.replace(/[0-9]+\s*$/, '').trim();
    if (!persistedSpeechNames[key] && !knownSpeechNames.has(key) && /^[A-ZÀ-Ỹ][A-ZÀ-Ỹ .'-]{1,}$/.test(value)) {
      const words = value.split(/\s+/).filter(Boolean);
      if (words.length > 1 || value.length <= 6) value = words.map(word => word.length <= 6 ? word.split('').join(' ') : word).join(' ');
    }
    speechNames.set(key, value);
    if (persistedSpeechNames[key] !== value) {
      persistedSpeechNames[key] = value;
      try { fs.mkdirSync(path.dirname(speechCachePath), { recursive: true }); fs.writeFileSync(speechCachePath, JSON.stringify(persistedSpeechNames, null, 2), 'utf8'); } catch (error) { say('Speech-name cache write failed:', error.message); }
    }
    return value;
  };
  let policyRoom = '';
  const recentGiftKeys = new Map();
  const pendingRelayMessages = [];

  const say = (...args) => log.log('[TikTok LIVE]', ...args);
  const sendAudioEvent = async (type, data) => {
    if (!audioTts || !data?.tts_text) { sendRelay(type, data); return; }
    if (!String(data.tts_text).trim()) { sendRelay(type, data); return; }
    if (!ttsVps && DIRECT_TTS_EVENTS.has(data.event)) {
      delete data.audio_url;
      data.audio_mixed = false;
      delete data.audio_effect;
      say(`Audio MP3 skipped event=${data.event} mode=direct_tts`);
      sendRelay(type, data);
      return;
    }
    try {
      const effect = data.event === 'gift'
        ? (Math.random() < 0.5 ? 'gift_coin.mp3' : 'gift_kiss.mp3')
        : data.event === 'member' || data.event === 'social_join' ? 'viewer_join.mp3' : null;
      let audio;
      let mixed = Boolean(effect);
      try {
        audio = effect ? await audioTts.synthesizeWithEffect(data.tts_text, effect) : await audioTts.synthesize(data.tts_text);
        if (!audio || !audio.filename || (effect && (!audio.processed || !audio.mixed || audio.size <= 0))) throw new Error(effect ? `Effect mix failed: ${effect}` : 'TTS returned no audio');
      } catch (error) {
        if (!effect) throw error;
        say(`Audio effect failed event=${data.event} effect=${effect}: ${error.message}`);
        try {
          audio = await audioTts.synthesize(data.tts_text);
          mixed = false;
          say(`Audio fallback voice event=${data.event} effect=${effect}`);
        } catch (fallbackError) {
          audio = null;
          mixed = false;
          say(`Audio fallback failed event=${data.event}: ${fallbackError.message}`);
        }
      }
      if (!audio || !audio.filename) {
        delete data.audio_url;
        data.audio_mixed = false;
        delete data.audio_effect;
        say(`Audio unavailable event=${data.event}; sending event without audio`);
      } else {
        data.audio_url = `${audioBaseUrl}/live/audio/${audio.filename}`;
        data.audio_mixed = mixed;
        data.audio_effect = mixed ? effect : undefined;
        say(`Audio ready event=${data.event} mixed=${data.audio_mixed} file=${audio.filename} size=${audio.size || 'unknown'}`);
        if (data.event === 'command') say(`COMMAND_AUDIO_READY command_id=${data.command_id || 'unknown'} file=${audio.filename}`);
      }
    } catch (error) {
      say(`Audio TTS failed event=${data.event}:`, error.message);
      data.audio_mixed = false;
      delete data.audio_effect;
      if (data.event !== 'gift' && data.event !== 'member' && data.event !== 'social_join') throw error;
    }
    say(`sendRelay event=${data.event}`);
    sendRelay(type, data);
  };
  const sendRelay = (type, data) => {
    const message = JSON.stringify({ type, data: { account_id: accountId, ...data } });
    if (relay?.readyState === 1 && relayReady) relay.send(message);
    else if (pendingRelayMessages.length < 50) pendingRelayMessages.push(message);
  };
  const sendLiveState = (data) => {
    const viewerValue = Number(data.viewer_count);
    if (data.viewer_count !== undefined && (!Number.isFinite(viewerValue) || viewerValue <= 0) && Number(lastLiveState.viewer_count) > 0) delete data.viewer_count;
    lastLiveState = { ...lastLiveState, ...data, updated_at: new Date().toISOString() };
    sendRelay('live_state', lastLiveState);
  };
  const userName = data => {
    const nickname = String(data?.user?.nickname || '').trim();
    const withoutTrailingDigits = nickname.replace(/[0-9]+\s*$/, '').trim();
    const lettersOnly = withoutTrailingDigits.replace(/[^\p{L}\s.'-]/gu, '').trim();
    if (lettersOnly.length < 2) return 'một người xem';
    return lettersOnly.split(/\s+/u).slice(0, 5).join(' ');
  };
  const detectTextEmotes = text => {
    let value = String(text || '');
    const replacements = [
      [/(:v|:-?v)/gi, '[icon vui]'],
      [/(:-?D|=+D|x-?D|XD|:D+)/gi, '[icon cười lớn]'],
      [/(=+\)|:+\)+|:-?\)+)/g, '[icon cười]'],
      [/(=+\(|:+\(+|:-?\(+)/g, '[icon buồn]'],
      [/(;-?\)|;D|\^[_-]?\^|\^\^)/gi, '[icon vui]'],
      [/(<3|♥|❤)/g, '[icon yêu thích]'],
      [/(T_T|T-T|:'\(|:\'\()/gi, '[icon khóc]'],
      [/(>:|>:-\(|>:\()/g, '[icon tức giận]']
    ];
    for (const [pattern, replacement] of replacements) value = value.replace(pattern, replacement);
    return value;
  };

  const MAX_SPEAKABLE_CHAT_LENGTH = 180;
  const normalizeFilterText = normalizeBannedText;
  const isBannedChat = text => containsBannedTerm(text) || String(text || '').length > MAX_SPEAKABLE_CHAT_LENGTH;
  const shortcutWord = word => new RegExp(`(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`, 'giu');
  const chatShortcuts = [
    [shortcutWord('e'), 'em'], [shortcutWord('a'), 'anh'], [shortcutWord('cj'), 'chị'], [shortcutWord('j'), 'gì'], [shortcutWord('chs'), 'chơi'], [shortcutWord('ik'), 'đi'], [shortcutWord('kb'), 'kết bạn'], [shortcutWord('bb'), 'bái bai'],
    [shortcutWord('ko|kh|k'), 'không'], [shortcutWord('dc|đc'), 'được'],
    [shortcutWord('mn'), 'mọi người'], [shortcutWord('bn'), 'bạn'], [shortcutWord('mk'), 'mình'], [shortcutWord('dth'), 'dễ thương'],
    [shortcutWord('ff'), 'Free Fire'], [shortcutWord('lq'), 'Liên Quân'], [shortcutWord('ntn'), 'như thế nào'], [shortcutWord('vs'), 'với'], [shortcutWord('r'), 'rồi'],
    [shortcutWord('vl'), 'rất là'], [shortcutWord('xg'), 'xong'], [shortcutWord('ms'), 'mới'], [shortcutWord('ok'), 'ô kê']
  ];
  const expandChatShortcuts = text => chatShortcuts.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), String(text || ''));
  const formatChatText = (name, rawComment) => {
    const safeName = containsBannedTerm(name) ? 'một người xem' : name;
    rawComment = expandChatShortcuts(rawComment);
    if (isBannedChat(rawComment) || containsBannedTerm(name)) { say('CHAT_BLOCKED', JSON.stringify({ name, rawComment })); return {
      message: rawComment.length > MAX_SPEAKABLE_CHAT_LENGTH
        ? `${safeName} đã gửi tin nhắn dài, đã ẩn phần đọc`
        : `${safeName} đã gửi tin nhắn vi phạm, đã ẩn phần đọc`,
      ttsText: ''
    }; }
    const converted = detectTextEmotes(rawComment);
    const icons = [...converted.matchAll(/\[icon ([^\]]+)\]/g)].map(match => match[1]);
    const plain = converted.replace(/\[icon [^\]]+\]/g, '').replace(/[\s​‌‍️]+/gu, ' ').trim();
    const iconNames = icons.map(icon => icon === 'yêu thích' ? 'tim' : `icon ${icon}`);
    const iconPart = iconNames.length ? `đã thả ${iconNames.join(' và ')}` : '';
    if (!plain && iconPart) return { message: `${safeName} ${iconPart}`, ttsText: `${safeName} ${iconPart}` };
    if (plain && iconPart) return { message: `${safeName} đã nói ${plain} và ${iconPart}`, ttsText: `${safeName} đã nói ${plain} và ${iconPart}` };
    if (plain) return { message: `${safeName}: ${plain}`, ttsText: `${name} nói ${plain}` };
    return { message: `${name} đã gửi một tin nhắn`, ttsText: `${name} đã gửi một tin nhắn` };
  };

  const connectRelay = () => {
    if (stopping) return;
    relay = new WebSocket(relayUrl);
    relay.addEventListener('open', () => {
      say('Relay connected');
      relay.send(JSON.stringify({ type: 'auth', role: 'producer', account_id: accountId, token: producerToken, source, producer_id: producerId || `${source}-${accountId}` }));
    });
    relay.addEventListener('message', event => {
      say('Relay:', event.data);
      try { const message = JSON.parse(event.data); if (message.type === 'ready') { relayReady = true; while (pendingRelayMessages.length) relay.send(pendingRelayMessages.shift()); sendLiveState(lastLiveState); } else if (message.type === 'audio_mode' && message.account_id === accountId) { ttsVps = message.tts_vps !== false; say(`Audio mode account=${accountId} tts_vps=${ttsVps}`); } } catch {}
    });
    relay.addEventListener('error', () => say('Relay connection error'));
    relay.addEventListener('close', () => { if (!stopping) setTimeout(connectRelay, 5000); });
  };

  const pendingBatches = { member: [], chat: [], follow: [], share: [], like: [] };
  const adminUsers = new Set(['phzg999', String(accountId || '').trim().replace(/^@/, '').toLowerCase()].filter(Boolean));
  const quizSourcePath = path.join(process.cwd(), 'data', 'cau_do_dan_gian.json');
  const normalizeAnswer = text => String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  let quizQuestions = [];
  try {
    const source = JSON.parse(fs.readFileSync(quizSourcePath, 'utf8'));
    quizQuestions = source.map(item => ({
      id: item.id,
      category: item.category || '',
      question: String(item.question || '').trim(),
      displayAnswer: String(item.answer || '').trim(),
      normalizedAnswers: [...new Set(String(item.answer || '').split(/[,/]/).flatMap(part => {
        const clean = part.trim();
        const withoutParentheses = clean.replace(/\(([^)]*)\)/g, '|$1');
        return withoutParentheses.split('|').map(value => value.trim()).filter(Boolean);
      }).map(normalizeAnswer).filter(value => value && !['con', 'cai', 'qua', 'hoa', 'cay', 'cu', 'vien'].includes(value)))]
    })).filter(item => item.question && item.normalizedAnswers.length);
  } catch (error) { console.error(`[QUIZ] failed to load ${quizSourcePath}:`, error.message); }
  let quizState = null;
  let quizTimer = null;
  let autoQuiz = false;
  const quizPrefixes = new Set(['con', 'cai', 'qua', 'hoa', 'cay', 'cu', 'vien']);
  const isQuizAnswerCorrect = (text, state) => {
    const input = normalizeAnswer(text);
    if (!input || input.split(' ').every(word => quizPrefixes.has(word))) return false;
    const candidates = [input, ...input.split(' ').slice(1).join(' ').split('|')].filter(Boolean);
    return state.normalizedAnswers.some(answer => candidates.some(candidate => candidate === answer || (answer.split(' ').length >= 2 && candidate.split(' ').slice(-answer.split(' ').length).join(' ') === answer) || (candidate.split(' ').length >= 2 && answer.split(' ').slice(-candidate.split(' ').length).join(' ') === candidate)));
  };
  const sendCommandEvent = async (text, priority = 180, commandId = crypto.randomUUID()) => sendAudioEvent('event', { event: 'command', priority, tts_text: text, message: text, command_id: commandId, created_at: new Date().toISOString() });
  const finishQuiz = async (winner = null) => {
    if (!quizState) return;
    const state = quizState; quizState = null; if (quizTimer) clearTimeout(quizTimer); quizTimer = null;
    const text = winner ? `Chúc mừng ${speechName(winner.name)} đã trả lời đúng. Đáp án là ${state.displayAnswer}.` : `Hiện không có ai trả lời đúng. Đáp án là ${state.displayAnswer}.`;
    await sendCommandEvent(text, 190);
    if (autoQuiz) setTimeout(() => startQuiz(), 500);
  };
  const startQuiz = async () => {
    if (quizState) return false;
    if (!quizQuestions.length) { say('QUIZ_ERROR no questions loaded'); return false; }
    const item = quizQuestions[Math.floor(Math.random() * quizQuestions.length)];
    quizState = { ...item, startedAt: Date.now(), announcedRepeat: false };
    say(`QUIZ_START id=${item.id} question=${JSON.stringify(item.question)}`);
    await sendCommandEvent(`${item.question} Bạn có 30 giây để trả lời.`, 190);
    quizTimer = setTimeout(() => finishQuiz(), 30000);
    return true;
  };
  const recentChatText = new Map();
  let batchTimer;
  const rawChat = item => String(item?.comment ?? item?.message ?? item?.content ?? item?.text ?? item?.desc ?? item?.chatMessage?.content ?? item?.chatMessage?.text ?? '').trim();
  const chatSpeech = item => formatChatText(speechName(userName(item)), rawChat(item)).ttsText;
  const countWords = text => String(text || '').trim().split(/\s+/u).filter(Boolean).length;
  const takeChatBatch = () => {
    if (pendingBatches.chat.length < 4) return pendingBatches.chat.splice(0);
    const items = [];
    let totalWords = 0;
    while (pendingBatches.chat.length) {
      const candidate = pendingBatches.chat[0];
      const candidateText = chatSpeech(candidate);
      const candidateWords = countWords(candidateText);
      if (items.length >= 4 && totalWords + candidateWords >= 20) break;
      pendingBatches.chat.shift();
      items.push(candidate);
      totalWords += candidateWords;
    }
    return items.length >= 4 ? items : [];
  };
  const takeNamedBatch = kind => pendingBatches[kind].splice(0, 4);
  const flushBatch = async kind => {
    const items = kind === 'like' ? pendingBatches.like.splice(0, 4)
      : kind === 'chat' ? takeChatBatch()
      : kind === 'member' ? pendingBatches.member.splice(0, pendingBatches.member.length > 7 ? 4 : Math.min(2, pendingBatches.member.length))
      : takeNamedBatch(kind);
    if (!items.length) return;
    const names = items.map(item => { const raw = userName(item); if (raw === 'một người xem') say(`SHARE_ACTOR_MISSING kind=${kind} payload=${JSON.stringify(item?.user || {})}`); return speechName(raw); }).filter(Boolean);
    const text = kind === 'member'
      ? `Chào mừng ${names.join(', ')} đã tham gia phiên live`
      : kind === 'chat'
        ? items.map(chatSpeech).filter(Boolean).join('. ')
        : kind === 'follow'
          ? `Cảm ơn ${names.join(', ')} đã follow`
          : kind === 'share'
            ? `Cảm ơn ${names.join(', ')} đã chia sẻ live`
            : `${names.join(', ')} đã thả tim`;
    if (!text) return;
    await sendAudioEvent('event', { event: kind, priority: kind === 'like' ? 0 : kind === 'member' ? 80 : 10, display_name: names.join(', '), message: text, tts_text: text, batch_count: items.length, batched: true, username: identity(items[0].user), created_at: new Date().toISOString() });
  };
  const scheduleBatch = kind => {
    const limit = kind === 'like' ? 4 : kind === 'chat' ? 4 : 4;
    if (kind === 'chat' && pendingBatches.chat.length >= 4) return flushBatch(kind);
    if (kind !== 'member' && kind !== 'chat' && pendingBatches[kind].length >= limit) return flushBatch(kind);
    clearTimeout(batchTimer);
    batchTimer = setTimeout(() => { for (const type of ['member', 'chat', 'follow', 'share', 'like']) flushBatch(type); }, 1200);
  };
  const processChatCommand = async data => {
    const text = rawChat(data);
    const username = chatUsername(data?.user);
    if (quizState && !text.startsWith('/') && isQuizAnswerCorrect(text, quizState)) { await finishQuiz({ name: username || userName(data) }); return true; }
    if (!text.startsWith('/')) return false;
    const command = text.split(/\s+/)[0].toLowerCase();
    const admin = adminUsers.has(username);
    say('CHAT_COMMAND_DEBUG', JSON.stringify({ text, user: data?.user, username, adminUsers: [...adminUsers], admin }));
    say('COMMAND_AUTH', JSON.stringify({ received: username, admins: [...adminUsers], user: data?.user }));
    sendRelay('event', { event: 'command_debug', message: `Lệnh ${command} | user=${username || 'unknown'} | admin=${admin ? 'yes' : 'no'}`, command, username, admin, created_at: new Date().toISOString() });
    say(`COMMAND_RECEIVED username=${username || 'unknown'} command=${command} admin=${admin}`);
    if (/^\/[1-4]$/.test(command) || command === '/autocaudo' || command === '/dungcaudo') {
      if (!admin) { say(`COMMAND_REJECTED username=${username || 'unknown'} command=${command}`); return true; }
      say(`COMMAND_ADMIN username=${username} command=${command}`);
      if (/^\/[1-4]$/.test(command)) {
        const commandId = `chat-command-${Date.now()}-${username}-${command}`;
        const commandTexts = {
          '/1': 'Hãy follow và thả tim giúp nha.',
          '/2': 'Cảm ơn các bạn đã tham gia phiên live. Chúc các bạn vui vẻ nha.',
          '/3': 'Anh em qua follow kênh a cộng pê hắc dét gờ chín chín chín giúp với nha.',
          '/4': 'Dorami live nhiều game ngẫu nhiên theo tâm trạng nhé.'
        };
        say(`COMMAND_AUDIO_REQUEST command=${command} username=${username} command_id=${commandId}`);
        await sendCommandEvent(commandTexts[command], 180, commandId);
        say(`COMMAND_AUDIO_SENT command=${command} command_id=${commandId}`);
      }
      else if (command === '/autocaudo') { autoQuiz = true; await sendCommandEvent('Đã bật tự động câu đố.', 180); }
      else { autoQuiz = false; if (quizTimer) clearTimeout(quizTimer); quizTimer = null; quizState = null; await sendCommandEvent('Đã dừng câu đố tự động.', 180); }
      return true;
    }
    if (command === '/caudo') {
      if (quizState) { if (!quizState.announcedRepeat) { quizState.announcedRepeat = true; await sendCommandEvent('Câu đố hiện tại chưa kết thúc, vui lòng chờ.', 180); } return true; }
      await startQuiz(); return true;
    }
    if (quizState && isQuizAnswerCorrect(text, quizState)) { await finishQuiz({ name: username || userName(data) }); return true; }
    return true;
  };
  const emitEvent = async (event, data) => {
    if (event === 'chat' && await processChatCommand(data)) return;
    if (event === 'like') {
      const likeKey = identity(data.user), likeNow = Date.now();
      for (const [id, at] of likes) { if (likeNow - at >= 5000) likes.delete(id); }
      if (likes.has(likeKey)) return;
      likes.set(likeKey, likeNow);
    }
    if (event === 'chat') {
      say('CHAT_RECEIVED:', JSON.stringify(data));
      const chatIdentity = identity(data.user) || String(data?.user?.nickname || data?.user?.uniqueId || 'anonymous-' + userName(data)).trim();
      const chatKey = `${chatIdentity}:${normalizeFilterText(rawChat(data))}`;
      const chatNow = Date.now();
      if (chatKey.endsWith(':') || chatNow - (recentChatText.get(chatKey) || 0) < 10000) return;
      recentChatText.set(chatKey, chatNow);
    }
    if (event === 'member' || event === 'chat' || event === 'like' || event === 'follow' || event === 'share') {
      pendingBatches[event].push(data);
      if (event === 'member' && pendingBatches.member.length > 7) return flushBatch('member');
      if (event === 'chat' && pendingBatches.chat.length >= 4) return flushBatch('chat');
      return scheduleBatch(event);
    }
    const key = identity(data.user), now = Date.now();
    if (event === 'like') {
      for (const [id, at] of likes) { if (now - at < 5000) break; likes.delete(id); }
      if (likes.has(key)) return;
      likes.set(key, now);
    }
    if (event === 'gift' && key) donors.add(key);
    const rank = ranks.get(key);
    const priority = event === 'like' ? 0 :
      (event === 'gift' ? 100 : event === 'member' || event === 'social_join' ? 80 : 0) +
      (rank ? 100 - rank * 12 : donors.has(key) ? 50 : 0) +
      ({chat: 10, follow: 5, share: 5}[event] || 1);
    const rawName = userName(data);
    const name = speechName(rawName);
    const spokenName = name;
    const rawComment = rawChat(data);
    const comment = detectTextEmotes(rawComment);
    const emoteList = Array.isArray(data?.emoteList) ? data.emoteList : (Array.isArray(data?.emotes) ? data.emotes : []);
    const emoteIds = emoteList.map(item => String(item?.emoteId || item?.id || '').trim()).filter(Boolean);
    const emoteUrls = emoteList.map(item => String(item?.url || item?.imageUrl || item?.image?.url || '').trim()).filter(value => /^https?:\/\//i.test(value));
    const giftId = event === 'gift' ? data.giftId ?? data.gift?.id ?? data.giftDetails?.giftId : undefined;
    const giftRawName = event === 'gift' ? [data.gift?.name, data.giftDetails?.giftName, data.extendedGiftInfo?.name].map(value => typeof value === 'string' ? value.trim() : '').find(value => value && !/^\d+$/.test(value)) : undefined;
    const giftInfo = event === 'gift' ? normalizeGiftName(giftRawName, giftId) : { original: '', normalized: '' };
    if (event === 'gift') say(`GIFT_NAME_NORMALIZED id=${giftId || 'unknown'} original=${JSON.stringify(giftInfo.original)} normalized=${JSON.stringify(giftInfo.normalized)}`);
    let message = `${name} đã có hoạt động`;
    let ttsText = message;
    if (event === 'member' || event === 'social_join') { message = `${name} đã vào LIVE`; ttsText = `Chào mừng ${spokenName} đã vào live`; }
    if (event === 'follow') { message = `${name} đã follow`; ttsText = `Cảm ơn ${name} đã follow`; }
    if (event === 'share') { message = `${name} đã chia sẻ LIVE`; ttsText = `Cảm ơn ${name} đã chia sẻ live`; }
    if (event === 'like') { message = `${name} đã thả tim`; ttsText = `${name} đã thả tim`; }
    if (event === 'chat') { const chat = formatChatText(name, rawComment); message = chat.message; ttsText = chat.ttsText; if (!rawComment) say('Chat event không có nội dung:', JSON.stringify(data)); }
    if (event === 'gift') {
      const count = Number(data.repeatCount) > 0 ? data.repeatCount : 1;
      message = `${name} đã tặng ${count} ${giftInfo.normalized}`;
      ttsText = `Cảm ơn ${name} đã tặng ${count} ${giftInfo.normalized}`;
    }
    const capturedAt = new Date().toISOString();
    const iconCandidates = data?.giftDetails?.giftImage?.url || data?.giftDetails?.giftImage?.urls || data?.giftDetails?.icon?.url || [];
    const giftIconUrl = Array.isArray(iconCandidates) ? iconCandidates[0] : String(iconCandidates || '');
    await sendAudioEvent('event', { event, priority, gifter_rank: rank, username: data?.user?.uniqueId || '', display_name: name, message, tts_text: ttsText, comment: event === 'chat' ? comment : undefined, gift_name: event === 'gift' ? giftInfo.normalized : undefined, gift_name_original: event === 'gift' ? giftInfo.original : undefined, gift_count: data.repeatCount, giftId, gift_icon_url: event === 'gift' && /^https?:\/\//i.test(giftIconUrl) ? giftIconUrl : undefined, emote_ids: emoteIds, emote_urls: emoteUrls, captured_at: capturedAt, created_at: capturedAt });
  };

  const connectTikTok = async () => {
    if (stopping) return;
    let roomId = null;
    try {
      sendLiveState({ state: 'checking', phase: 'checking_live', viewer_count: null, error: null });
      connection = new TikTokLiveConnection(username, {
        processInitialData: false,
        fetchRoomInfoOnConnect: false,
        enableExtendedGiftInfo: false
      });
      connection.on(WebcastEvent.ROOM_USER, data => {
        if (Array.isArray(data.ranksList)) {
          ranks.clear();
          data.ranksList.slice(0, 3).forEach((entry, i) => {
            const id = identity(entry.user), rank = Number(entry.rank || i + 1);
            if (id && rank >= 1 && rank <= 3) ranks.set(id, rank);
          });
        }
        const candidates = [data?.viewerCount, data?.viewer_count, data?.userCount, data?.user_count, data?.memberCount, data?.member_count, data?.roomInfo?.userCount, data?.roomInfo?.viewerCount].map(Number).filter(value => Number.isFinite(value) && value > 0);
        const viewerCount = candidates[0];
        if (viewerCount) sendLiveState({ state: 'online', phase: 'connected', viewer_count: viewerCount });
        else say('Viewer statistic unavailable:', JSON.stringify(data));
      });
      const recentMembers = new Map();
      const handleMember = data => { const key = data?.user?.userId || data?.user?.uniqueId || userName(data); const now = Date.now(); if (now - (recentMembers.get(key) || 0) < 5000) return; recentMembers.set(key, now); emitEvent('member', data); };
      connection.on(WebcastEvent.MEMBER, handleMember);
      connection.on(WebcastEvent.SOCIAL, data => {
        const action = String(data?.action || data?.displayType || data?.msgType || data?.socialAction || '').toLowerCase();
        const looksLikeJoin = /enter|join|rejoin|member|room_user|roomuser/.test(action) || data?.action === 1 || data?.action === '1';
        if (looksLikeJoin) handleMember(data);
        else say('Social event ignored:', JSON.stringify({ action, user: data?.user?.nickname || data?.user?.uniqueId }));
      });
      connection.on(WebcastEvent.FOLLOW, data => emitEvent('follow', data));
      connection.on(WebcastEvent.SHARE, data => emitEvent('share', data));
      connection.on(WebcastEvent.LIKE, data => emitEvent('like', data));
      connection.on(WebcastEvent.CHAT, data => { say('TIKTOK_CHAT_EVENT:', JSON.stringify(data)); emitEvent('chat', data); });
      connection.on(WebcastEvent.EMOTE, data => emitEvent('chat', { ...data, comment: data?.comment || 'đã gửi icon', emoteList: data?.emoteList || [] }));
      connection.on(WebcastEvent.GIFT, data => {
        const giftId = data?.giftId ?? data?.gift?.id ?? data?.giftDetails?.giftId ?? '';
        const giftTypeRaw = data?.giftDetails?.giftType ?? data?.giftType ?? '';
        const giftType = Number(giftTypeRaw);
        const repeatEnd = data?.repeatEnd;
        const repeatCount = data?.repeatCount ?? '';
        const giftName = data?.gift?.name || data?.giftDetails?.giftName || data?.extendedGiftInfo?.name || '';
        say(`Gift received giftId=${giftId} giftType=${giftTypeRaw} giftTypeNumber=${Number.isFinite(giftType) ? giftType : 'unknown'} repeatEnd=${repeatEnd} repeatCount=${repeatCount} giftName=${JSON.stringify(giftName)}`);
        if (giftType === 1 && repeatEnd === false) { say(`Gift streak in progress giftId=${giftId} repeatCount=${repeatCount}`); return; }
        const key = `${data?.user?.userId || data?.user?.uniqueId || 'user'}:${giftId || 'gift'}:${repeatCount || 1}`;
        const now = Date.now();
        if (now - (recentGiftKeys.get(key) || 0) < 8000) { say('Duplicate gift suppressed', key); return; }
        recentGiftKeys.set(key, now);
        for (const [oldKey, time] of recentGiftKeys) if (now - time > 60000) recentGiftKeys.delete(oldKey);
        emitEvent('gift', data);
      });
      connection.on(ControlEvent.CONNECTED, state => { say(`Connected room ${state.roomId}`); sendLiveState({ state: 'online', phase: 'connected', room_id: state.roomId, viewer_count: Number(state.roomInfo?.userCount) > 0 ? Number(state.roomInfo.userCount) : null, error: null }); });
      connection.on(WebcastEvent.STREAM_END, () => { say('LIVE ended'); sendLiveState({ state: 'offline', phase: 'stream_end', viewer_count: null, error: null }); });
      connection.on(ControlEvent.DISCONNECTED, data => { say('TikTok disconnected', data?.code || ''); if (!stopping) retryTikTok(); });
      connection.on(ControlEvent.ERROR, data => log.error('[TikTok LIVE] Error:', data?.info || data?.exception || data));

      const isLive = await connection.fetchIsLive(username);
      say(`Live preflight for @${username}: ${isLive}`);
      if (!isLive) {
        sendLiveState({ state: 'offline', phase: 'preflight', viewer_count: null, error: null });
        retryTikTok();
        return;
      }
      sendLiveState({ state: 'checking', phase: 'resolving_room', viewer_count: null, error: null });
      roomId = await connection.fetchRoomId(username);
      say(`Resolved room for @${username}: ${roomId}`);
      sendLiveState({ state: 'checking', phase: 'connecting_room', room_id: roomId, viewer_count: null, error: null });
      if (policyRoom !== String(roomId)) { likes.clear(); ranks.clear(); donors.clear(); recentGiftKeys.clear(); policyRoom = String(roomId); }
      await connection.connect(roomId);
    } catch (error) {
      const name = error?.name || 'UnknownError';
      const message = error?.message || String(error);
      const isExplicitOffline = name === 'UserOfflineError';
      const isDeviceBlocked = /DEVICE_BLOCKED/i.test(message) || /DEVICE_BLOCKED/i.test(name);
      const state = isExplicitOffline ? 'offline' : isDeviceBlocked ? 'blocked' : 'error';
      const phase = isExplicitOffline ? 'preflight' : 'connect_room';
      sendLiveState({ state, phase, room_id: roomId, viewer_count: null, error: `${name}: ${message}` });
      say(`TikTok ${state}: ${name}: ${message}`);
      if (isDeviceBlocked) say('TikTok blocked this connector device/IP; use an authorized/normal client environment or official integration.');
      retryTikTok(isDeviceBlocked ? 300000 : 30000);
    }
  };
  const retryTikTok = (delay = 30000) => { if (!stopping && !reconnectTimer) reconnectTimer = setTimeout(() => { reconnectTimer = null; connectTikTok(); }, delay); };
  const stop = async () => { stopping = true; clearTimeout(reconnectTimer); relay?.close(); await connection?.disconnect?.(); };

  if (!username || !accountId || !relayUrl) throw new Error('Missing TIKTOK_USERNAME, LIVE_ACCOUNT_ID or RELAY_URL');
  connectRelay();
  try {
    const module = require('tiktok-live-connector');
    TikTokLiveConnection = module.TikTokLiveConnection;
    WebcastEvent = module.WebcastEvent;
    ControlEvent = module.ControlEvent;
    connectTikTok();
  } catch (requireError) {
    import('tiktok-live-connector').then(module => { TikTokLiveConnection = module.TikTokLiveConnection; WebcastEvent = module.WebcastEvent; ControlEvent = module.ControlEvent; connectTikTok(); }).catch(error => log.error('[TikTok LIVE] Library load failed:', error));
  }
  return { stop };
}

module.exports = { startTikTokLiveBridge };
