#!/usr/bin/env node
'use strict';

const input = process.argv[2];
if (!input) {
  console.error('Usage: node test-tiktok-live.cjs "https://www.tiktok.com/@username/live"');
  process.exit(1);
}

let url;
try { url = new URL(input); } catch { console.error('FAIL: URL không hợp lệ'); process.exit(1); }
if (!['https:', 'http:'].includes(url.protocol) || !url.hostname.endsWith('tiktok.com')) {
  console.error('FAIL: chỉ chấp nhận URL TikTok https://www.tiktok.com/...');
  process.exit(1);
}

async function main() {
const started = Date.now();
const response = await fetch(url, {
  redirect: 'follow',
  signal: AbortSignal.timeout(20000),
  headers: {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36',
    accept: 'text/html,application/xhtml+xml'
  }
});
const html = await response.text();
console.log('URL:', url.href);
console.log('FINAL URL:', response.url);
console.log('HTTP:', response.status, response.statusText);
console.log('BYTES:', Buffer.byteLength(html), 'TIME:', `${Date.now() - started}ms`);

const patterns = {
  roomId: [/(?:roomId|room_id|roomID)["']?\s*[:=]\s*["']?(\d{5,})/i],
  viewerCount: [/(?:viewerCount|viewer_count|watchingCount)["']?\s*[:=]\s*["']?(\d+)/i],
  liveMarkers: [/(?:isLive|is_live|liveRoom|roomStatus|statusCode)/i, /LIVEviewercount/i]
};
const find = list => list.map(re => html.match(re)).find(Boolean);
const room = find(patterns.roomId);
const viewers = find(patterns.viewerCount);
const marker = find(patterns.liveMarkers);

console.log('ROOM_ID:', room ? room[1] : 'not found in HTML');
console.log('VIEWER_COUNT:', viewers ? viewers[1] : 'not found in HTML');
console.log('LIVE_MARKER:', marker ? 'found' : 'not found');

if (!response.ok) {
  console.log('RESULT: FAIL - TikTok trả HTTP lỗi; chưa thể kiểm tra LIVE.');
  process.exit(2);
}
if (room || viewers) {
  console.log('RESULT: POSSIBLE LIVE DATA - cần connector/API realtime để xác nhận.');
} else {
  console.log('RESULT: UNKNOWN - trang truy cập được nhưng HTML không chứa trạng thái LIVE realtime.');
  console.log('NOTE: relay hiện không tự kết nối TikTok; Node.js phải gửi live_state/event vào /live/ws.');
}
}

main().catch(error => { console.error('FAIL:', error.name + ': ' + error.message); process.exit(3); });
