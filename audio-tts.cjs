'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const gTTS = require('node-gtts');
const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const DEFAULT_PITCH = Number(process.env.LIVE_TTS_PITCH || 20);
const DEFAULT_RATE = Number(process.env.LIVE_TTS_RATE || -25);
const DEFAULT_VOLUME = Number(process.env.LIVE_TTS_VOLUME || 0);
const EFFECT_MIX_VERSION = 'effect-v3';

const QUICK_PHRASES = [
  'Hãy chia sẻ và thả tim giúp Đô ra mi nha.',
  ...['sáng', 'trưa', 'chiều', 'tối'].map(period => `Cảm ơn các bạn đã tham gia phiên live của Đô ra mi. Chúc các bạn buổi ${period} vui vẻ nha.`),
  'Cảm ơn bạn nha.',
  'Chào bạn đến với live của Đô ra mi.',
  'Cảm ơn bạn đã tặng quà cho Đô ra mi.',
  'Cảm ơn bạn đã thả tim cho Đô ra mi.',
  'Cảm ơn bạn đã follow Đô ra mi.',
  'Ô kê con dê.',
  'Đúng gòi bạn ơi.',
  'Ô tờ ô, nờ ô nô.',
  'Không nhé.',
  'Hahaha.',
  'Huhuhu.',
  'Ông cố ơi.'
];

function createAudioTts(root) {
  const dir = path.join(root, 'data', 'live-audio');
  fs.mkdirSync(dir, { recursive: true });
  const pending = new Map();
  const effectCacheIndexPath = path.join(dir, '.effect-cache-index.json');
  const effectCacheIndex = new Map();
  try {
    const saved = JSON.parse(fs.readFileSync(effectCacheIndexPath, 'utf8'));
    for (const [filename, version] of Object.entries(saved)) effectCacheIndex.set(filename, version);
  } catch {}
  for (const [filename, version] of effectCacheIndex) {
    if (version !== EFFECT_MIX_VERSION) {
      try { fs.rmSync(path.join(dir, filename), { force: true }); } catch {}
      effectCacheIndex.delete(filename);
    }
  }
  const saveEffectCacheIndex = () => fs.writeFileSync(effectCacheIndexPath, JSON.stringify(Object.fromEntries(effectCacheIndex)), 'utf8');
  try { saveEffectCacheIndex(); } catch {}
  const processWithFfmpeg = async (source, output) => {
    const pitch = Math.max(0.85, Math.min(1.35, 1 + DEFAULT_PITCH / 100));
    const rate = Math.max(0.75, Math.min(2, 1 + DEFAULT_RATE / 100));
    const volume = Math.max(0.1, Math.min(1.2, 1 + DEFAULT_VOLUME / 100));
    const sampleRate = Math.round(24000 * pitch);
    const atempo = Math.max(0.5, Math.min(2, rate / pitch));
    const filter = `asetrate=${sampleRate},aresample=24000,atempo=${atempo.toFixed(5)},volume=${volume.toFixed(3)}`;
    await execFileAsync(FFMPEG, ['-y', '-i', source, '-filter:a', filter, '-codec:a', 'libmp3lame', '-b:a', '96k', '-f', 'mp3', output]);
  };
  const effectDir = path.join(root, 'data', 'live-effects');
  const mixEffect = async (voiceFile, effectName, output) => {
    const effectFile = path.join(effectDir, effectName);
    if (!fs.existsSync(effectFile)) throw new Error(`Effect missing: ${effectFile}`);
    const kiss = effectName === 'gift_kiss.mp3';
    const effectInput = kiss ? ['-t', '2', '-i', effectFile] : ['-i', effectFile];
    const effectFilter = kiss
      ? '[0:a]atrim=duration=2,asetpts=N/SR/TB,volume=0.9,equalizer=f=1800:t=q:w=1:g=2[e]'
      : '[0:a]volume=0.9,equalizer=f=1800:t=q:w=1:g=2[e]';
    await execFileAsync(FFMPEG, ['-y', ...effectInput, '-i', voiceFile, '-filter_complex', `${effectFilter};[1:a]volume=1[v];[e][v]amix=inputs=2:duration=longest:dropout_transition=0[m]`, '-map', '[m]', '-codec:a', 'libmp3lame', '-b:a', '96k', '-f', 'mp3', output]);
  };
  const synthesizeWithEffect = async (text, effectName) => {
    const audio = await synthesize(text);
    if (!audio || !effectName) return audio;
    const clean = String(text).replace(/\s+/g, ' ').trim().slice(0, 400);
    const effectFile = path.join(effectDir, effectName);
    if (!fs.existsSync(effectFile)) throw new Error(`Effect missing: ${effectFile}`);
    const effectStat = fs.statSync(effectFile);
    const effectFingerprint = `${effectStat.size}:${effectStat.mtimeMs}`;
    const voiceStat = fs.statSync(path.join(dir, audio.filename));
    const voiceFingerprint = `${voiceStat.size}:${voiceStat.mtimeMs}`;
    const hash = crypto.createHash('sha256').update(`${EFFECT_MIX_VERSION}\\0${effectName}\\0${effectFingerprint}\\0${voiceFingerprint}\\0${DEFAULT_PITCH}\\0${DEFAULT_RATE}\\0${DEFAULT_VOLUME}\\0${clean}`).digest('hex');
    const filename = `${hash}.mp3`, output = path.join(dir, filename);
    effectCacheIndex.set(filename, EFFECT_MIX_VERSION);
    try { saveEffectCacheIndex(); } catch {}
    if (fs.existsSync(output)) {
      const size = fs.statSync(output).size;
      if (size > 0) return { filename, text: clean, processed: true, mixed: true, size };
    }
    const temp = `${output}.tmp-${process.pid}`;
    await mixEffect(path.join(dir, audio.filename), effectName, temp);
    fs.renameSync(temp, output);
    const size = fs.statSync(output).size;
    if (!size) throw new Error(`Mixed output is empty: ${output}`);
    return { filename, text: clean, processed: true, mixed: true, size };
  };
  const synthesize = text => {
    const clean = typeof text === 'string'
      ? text.replace(/\s+/g, ' ').trim().slice(0, 400)
      : String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!clean) return Promise.resolve(null);
    const hash = crypto.createHash('sha256').update(`vi\0${DEFAULT_PITCH}\0${DEFAULT_RATE}\0${DEFAULT_VOLUME}\0${clean}`).digest('hex');
    const filename = `${hash}.mp3`;
    const absolute = path.join(dir, filename);
    if (fs.existsSync(absolute)) return Promise.resolve({ filename, text: clean });
    if (pending.has(hash)) return pending.get(hash);
    const promise = new Promise((resolve, reject) => {
      const source = `${absolute}.source-${process.pid}.mp3`;
      const temp = `${absolute}.tmp-${process.pid}`;
      gTTS('vi').save(source, clean, async error => {
        if (error) { try { fs.rmSync(source, { force: true }); } catch {} reject(error); return; }
        try {
          await processWithFfmpeg(source, temp);
          fs.renameSync(temp, absolute);
          resolve({ filename, text: clean, processed: true });
        } catch (processError) {
          try { fs.rmSync(temp, { force: true }); fs.rmSync(source, { force: true }); } catch {}
          reject(new Error(`FFMPEG TTS FAILED: ${processError.message}`));
        }
        finally { try { fs.rmSync(source, { force: true }); } catch {} }
      });
    }).finally(() => pending.delete(hash));
    pending.set(hash, promise);
    return promise;
  };
  const quickFilenames = () => new Set(QUICK_PHRASES.map(text => {
    const clean = String(text).replace(/\s+/g, ' ').trim().slice(0, 400);
    return `${crypto.createHash('sha256').update(`vi\0${DEFAULT_PITCH}\0${DEFAULT_RATE}\0${DEFAULT_VOLUME}\0${clean}`).digest('hex')}.mp3`;
  }));
  const cleanupDynamicAudio = ({ maxAgeMs = 3 * 60 * 60 * 1000 } = {}) => {
    const keep = quickFilenames();
    const now = Date.now();
    let removed = 0;
    for (const filename of fs.readdirSync(dir)) {
      if (!/^[a-f0-9]{64}\.mp3$/.test(filename) || keep.has(filename)) continue;
      const absolute = path.join(dir, filename);
      try {
        const stat = fs.statSync(absolute);
        if (now - stat.mtimeMs >= maxAgeMs) { fs.rmSync(absolute, { force: true }); removed++; }
      } catch {}
    }
    return removed;
  };
  const prepareQuickPhrases = async () => { const results = []; for (const text of QUICK_PHRASES) { const audio = await synthesize(text); if (audio) results.push({ text, filename: audio.filename }); } return results; };
  return { dir, synthesize, synthesizeWithEffect, prepareQuickPhrases, cleanupDynamicAudio, quickPhrases: QUICK_PHRASES };
}
module.exports = { createAudioTts };
