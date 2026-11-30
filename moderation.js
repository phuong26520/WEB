'use strict';
// Match whole words, allowing punctuation, symbols and zero-width separators inside them.
const bannedWords=['đụ','địt','đéo','lồn','cặc','buồi','đĩ','chịch','đụ má','địt mẹ','vãi lồn','vãi cặc','dmm','đm','dmcs','đcm','vcl','vkl','cc','fuck','fucking','shit','bitch'];
const fold=s=>s.toLowerCase().normalize('NFC').replace(/[\u200b-\u200f\u2060\ufeff]/g,'');
const patterns=bannedWords.map(word=>new RegExp('(?<![\\p{L}\\p{N}])'+Array.from(fold(word)).map(c=>c===' '?'[\\s\\p{P}\\p{S}_]+':c).join('[\\p{P}\\p{S}\\s_]*')+'(?![\\p{L}\\p{N}])','u'));
function containsProfanity(value){return typeof value==='string'&&patterns.some(pattern=>pattern.test(fold(value)))}
module.exports={containsProfanity,bannedWords};
