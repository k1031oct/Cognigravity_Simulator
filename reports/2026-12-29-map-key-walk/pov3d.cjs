/** 3D の手動操作を基準と変更後で見比べる：(1) manualHeightCheck の準備と同じ手順で、投入した人が描く範囲にいるか (2) 範囲の中へ投入して 3D のキー。使い方: node pov3d.cjs <URL> */
const { chromium } = require('playwright');const { stepBeats } = require(process.env.HIP);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:480,height:360}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(process.argv[2]);await p.waitForFunction(()=>!!window.__cgInspect);
const out={url:process.argv[2]};const born=async()=>{await p.fill('#seed-input','1598');await p.click('#btn-reset');if((await p.textContent('#btn-reset')).includes('本当に'))await p.click('#btn-reset')};
await born();await stepBeats(p,40);
await p.evaluate(o=>{const s=__cgInspect.state();s.selectedId=s.agents.filter(a=>a.x>o.x+.03&&a.x<o.x+.97&&a.y>o.y+.03&&a.y<o.y+.97)[0].id},{x:4.375,y:5.875});
await p.evaluate(()=>document.getElementById('btn-pc-control').click());console.error('投入');await p.waitForFunction(()=>__cgView.pov()?.id!=null,null,{timeout:60000});
const me=()=>p.evaluate(()=>{const s=__cgInspect.state(),a=s.agents.find(x=>x.id===s.players.manualId),m=__cgView.manual();return{x:a.x*s.scale.sizeM,y:a.y*s.scale.sizeM,e:a.energy,m:m.log.meters,eye:m.height.eyeM,yaw:__cgView.renderer().povYaw()}});
out.keys=[];for(const k of ['w','d','Space','c']){const u=await me();await p.keyboard.down(k);await p.waitForTimeout(1000);const mid=await me();await p.keyboard.up(k);await p.waitForTimeout(1000);const v=await me();const d=Math.hypot(v.x-u.x,v.y-u.y);out.keys.push({k,movedM:+d.toFixed(3),askedM:+(v.m-u.m).toFixed(3),向き度:d>0?Math.round((((Math.atan2(v.y-u.y,v.x-u.x)-u.yaw)*180/Math.PI)+540)%360-180):null,eye:[+u.eye.toFixed(2),+mid.eye.toFixed(2),+v.eye.toFixed(2)]});console.error(JSON.stringify(out.keys.at(-1)))}
out.errors=errors;console.log(JSON.stringify(out));await b.close()})().catch(e=>{console.error(e.message);process.exit(1)});
