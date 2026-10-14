import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root='public/mylo-test/';
const personalities=fs.readFileSync(root+'personalities.js','utf8');
let demo=fs.readFileSync(root+'demo.js','utf8').replace(/render\(\);\s*$/, '');
const timers=[];const saved=new Map();
const sandbox={console,document:{querySelector:()=>null,querySelectorAll:()=>[]},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},window:{scrollTo(){}},setTimeout:fn=>timers.push(fn)};
vm.createContext(sandbox);vm.runInContext(personalities+'\n'+demo,sandbox);
function run(code){return vm.runInContext(code,sandbox)}
assert.equal(run('PROFILES.length'),14);
assert.equal(run('state.route'),'discover');
assert.equal(run('state.user.onboarded'),true);
for(const id of run('PROFILES.map(p=>p.id)')){
 const p=run(`PROFILES.find(p=>p.id===${JSON.stringify(id)})`);
 assert.ok(p.bio.length>50&&p.job&&p.detail&&p.opener);
 assert.ok(fs.existsSync(root+p.image));
}
assert.equal(run("chooseDemoReply(PROFILES[0],'I love chaat',[]).topic"),'food');
assert.equal(run("chooseDemoReply(PROFILES[0],'F1 is my favourite',[]).topic"),'hobbies');
assert.equal(run("chooseDemoReply(PROFILES[0],'I am feeling lonely',[]).topic"),'support');
assert.equal(run("chooseDemoReply(PROFILES[0],'are you a real person?',[]).topic"),'demo');
assert.equal(run("chooseDemoReply(PROFILES[0],'what is your phone number?',[]).topic"),'privacy');
assert.equal(run("chooseDemoReply(PROFILES[0],'where do you live?',[]).topic"),'city');
assert.equal(run("chooseDemoReply(PROFILES[0],'what do you do for work?',[]).topic"),'work');
assert.notEqual(run("chooseDemoReply(PROFILES[0],'food',[]).text"),run("chooseDemoReply(PROFILES[1],'food',[]).text"));
run("globalThis.h=[];for(let i=0;i<5;i++){const r=chooseDemoReply(PROFILES[0],'coffee',h);h.push({from:'them',text:r.text})}");
assert.equal(run('new Set(h.map(m=>m.text)).size'),5);
run("state.matches=['aditi'];state.activeChat='aditi';state.chats.aditi=[{from:'me',text:'<img src=x onerror=alert(1)>'}]");
let html=run('renderChats()');assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img src=x'));
assert.ok(html.includes('Scripted prototype, not a real person'));
assert.ok(run('profileCard(PROFILES[0])').includes('Product designer'));
run("render=()=>{};toast=()=>{};state.route='chats';sendDemoMessage('coffee');sendDemoMessage('duplicate while waiting')");
assert.equal(run('pendingReplies.size'),1);assert.equal(timers.length,1);timers.shift()();
assert.equal(run('pendingReplies.size'),0);assert.ok(run("state.chats.aditi.at(-1).text.includes('chaat')"));
run("sendDemoMessage('Any weekend plans?');resetDemo()");timers.shift()();assert.equal(run('Object.keys(state.chats).length'),0);
assert.ok(saved.size===0);
assert.ok(!fs.readFileSync(root+'index.html','utf8').includes('[EMBEDDED_IMAGE]'));
console.log('Mylo checks passed: 14 complete profiles, local portraits, topic routing, distinct voices, non-repeating replies, escaped chat HTML, one pending reply per chat, reset cancels replies, direct demo entry.');
