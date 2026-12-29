const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1480,height:860}});await p.goto('http://localhost:4173/');await p.waitForFunction(()=>!!window.__cgInspect);
await p.fill('#seed-input','1598');await p.click('#btn-reset');
await p.click('#btn-pc-control');await p.waitForTimeout(3000);
if(await p.evaluate(()=>!!document.querySelector('#btn-view-3d.is-on')))await p.click('#btn-view-3d');
const me=()=>p.evaluate(()=>{const s=__cgInspect.state(),a=s.agents.find(x=>x.id===s.players.manualId);return{mt:s.motionTick,x:a.x,y:a.y,e:a.energy,log:__cgView.manual().log.meters,size:s.scale.sizeM}});
await p.click('#btn-toggle');await p.waitForTimeout(500);
const r=[];for(const keys of [[],['d'],['Shift','d']]){const u=await me();for(const k of keys)await p.keyboard.down(k);await p.waitForTimeout(3000);for(const k of keys)await p.keyboard.up(k);const v=await me();r.push({keys,ticks:v.mt-u.mt,movedM:Math.hypot(v.x-u.x,v.y-u.y)*u.size,askedM:v.log-u.log,energy:[u.e,v.e]})}
// 押したまま窓を離れる・3D へ切り替える
await p.keyboard.down('d');await p.waitForTimeout(300);await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.waitForTimeout(100);const a=await me();await p.waitForTimeout(500);const c=await me();await p.keyboard.up('d');
console.log(JSON.stringify({r,afterBlurM:Math.hypot(c.x-a.x,c.y-a.y)*a.size}));await b.close()})();
