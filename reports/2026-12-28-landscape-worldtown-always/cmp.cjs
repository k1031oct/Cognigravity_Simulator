const {chromium}=require('playwright');const fs=require('fs');const t0=Date.now();
const V={1:[[390,844],[844,390],[667,375],[800,360],[932,430]],0:[[1280,800],[844,390]]};
(async()=>{const b=await chromium.launch();const out={base:{},new:{}};
const run=async(n,port,touch)=>{const p=await b.newPage({viewport:{width:800,height:480},hasTouch:!!touch});await p.route(u=>u.hostname!=='localhost',r=>r.abort());await p.route(/\.js$/,r=>r.abort());
await p.goto(`http://localhost:${port}/`,{waitUntil:'domcontentloaded'});await p.waitForLoadState('load');await p.evaluate(()=>{const e=document.getElementById('player-row');e.classList.remove('hidden');e.innerHTML='<span>伝道者 #233</span>'});
for(const max of [0,1]){if(max)await p.evaluate(()=>document.getElementById('sim-shell').classList.add('is-max'));
for(const [w,h] of V[touch]){await p.setViewportSize({width:w,height:h});
out[n][`${touch?'touch':'pc'}-${w}x${h}${max?'-max':''}`]=await p.evaluate(()=>{
for(const i of ['manual-bar','manual-stick','manual-updown','view-presets','btn-manual-fast','btn-pov-front'])document.getElementById(i).classList.remove('hidden');
document.querySelector('[data-preset=focus]').classList.remove('hidden');document.getElementById('view-presets').classList.add('with-stick');
document.getElementById('btn-manual').textContent='手動 #232 解除';document.getElementById('btn-pov').textContent='プレイヤー視点 #232';document.getElementById('btn-pov').classList.add('is-on');document.getElementById('btn-pov').disabled=false;
const o={};const c=document.getElementById('world-canvas-container').getBoundingClientRect();o.canvas=[c.x,c.y,c.width,c.height];
for(const e of document.querySelectorAll('#manual-bar>button:not(.hidden),#view-presets>button,#manual-updown>button,#manual-stick')){const r=e.getBoundingClientRect();let hit=0,tot=0;
for(let x=r.x+1;x<r.right;x+=3)for(let y=r.y+1;y<r.bottom;y+=2){tot++;const q=document.elementFromPoint(x,y);if(q&&e.contains(q))hit++}
const q=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
o[e.id||e.dataset.preset]={rect:[r.x,r.y,r.width,r.height].map(v=>+v.toFixed(2)),pressablePct:Math.round(hit/tot*100),center:q&&(q.id||q.dataset.preset||q.closest('[id]')?.id)}}return o});
console.error(Date.now()-t0,n,touch,w,h,max)}}await p.close()};
await Promise.all([run('base',4301,1),run('new',4302,1)]);await Promise.all([run('base',4301,0),run('new',4302,0)]);
await b.close();fs.writeFileSync(process.argv[2],JSON.stringify(out,null,1));
for(const k in out.base){const d=Object.keys(out.base[k]).filter(e=>JSON.stringify(out.base[k][e])!==JSON.stringify(out.new[k][e]));console.log(k,d.length?'DIFF':'SAME');for(const e of d)console.log('  ',e,JSON.stringify(out.base[k][e]),'=>',JSON.stringify(out.new[k][e]))}
})();
