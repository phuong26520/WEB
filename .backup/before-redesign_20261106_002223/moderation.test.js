const test=require('node:test'),assert=require('node:assert/strict');
const {containsProfanity}=require('./moderation');
test('Blocks profanity and separator evasion',()=>{for(const value of ['l.ồ.n','L,,,Ồ...N','đ ị t','đ\u200bị\u200bt','đụ má','F.U.C.K','v_c_l'])assert.equal(containsProfanity(value),true,value)});
test('Preserves ordinary Vietnamese and substrings',()=>{for(const value of ['Con lợn lớn','Đi chơi cùng bạn','Bún đậu, cà phê','Scunthorpe','classical music','Xin chào!','Địa điểm: quận 1'])assert.equal(containsProfanity(value),false,value)});
