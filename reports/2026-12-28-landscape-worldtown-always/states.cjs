// アプリの JS を止め、HTML と CSS だけで表示の状態ごとの押せる割合を測る。node states.cjs <出力>
const {chromium}=require('playwright');const fs=require('fs');
const S={
 '視点中・手動操作なし':{pov:1,manual:0,focus:1},'視点中・手動操作中・「選んだ人へ」なし':{pov:1,manual:1,stick:1,focus:0},
 '視点の外・手動操作中':{pov:0,manual:1,stick:0,focus:1},'視点の外・手動操作中・「選んだ人へ」なし':{pov:0,manual:1,stick:0,focus:0},'視点の外・手動操作なし（解除の行なし）':{pov:0,manual:0,stick:0,focus:1,bar:0}};
(async()=>{const b=await chromium.launch();const out={};
for(const [n,port] of [['base',4301],['new',4302]]){const p=await b.newPage({viewport:{width:800,height:480},hasTouch:true});await p.route(u=>u.hostname!=='localhost',r=>r.abort());await p.route(/\.js$/,r=>r.abort());
await p.goto(`http://localhost:${port}/`,{waitUntil:'load'});await p.evaluate(()=>{const e=document.getElementById('player-row');e.classList.remove('hidden');e.innerHTML='<span>伝道者 #233</span>'});
for(const [w,h] of [[667,375],[800,360],[844,390]]){await p.setViewportSize({width:w,height:h});for(const k in S){
const r=await p.evaluate(s=>{const $=i=>document.getElementById(i);const sh=(e,v)=>e.classList.toggle('hidden',!v);
sh($('manual-bar'),s.bar!==0);sh($('view-presets'),1);sh($('manual-stick'),s.stick);sh($('manual-updown'),s.stick);sh($('btn-manual-fast'),s.manual);sh($('btn-pov-front'),s.pov);
sh(document.querySelector('[data-preset=focus]'),s.focus);$('view-presets').classList.toggle('with-stick',!!s.stick);$('btn-pov').disabled=false;$('btn-pov').classList.toggle('is-on',!!s.pov);
$('btn-manual').textContent=s.manual?'手動 #232 解除':'手動操作';$('btn-pov').textContent=s.pov?'プレイヤー視点 #232':'プレイヤー視点';
const o={};for(const e of document.querySelectorAll('#manual-bar>button:not(.hidden),#view-presets>button:not(.hidden)')){const r=e.getBoundingClientRect();let hit=0,tot=0;
for(let x=r.x+1;x<r.right;x+=3)for(let y=r.y+1;y<r.bottom;y+=2){tot++;const q=document.elementFromPoint(x,y);if(q&&e.contains(q))hit++}
const q=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);o[e.id||e.dataset.preset]=[Math.round(r.x),Math.round(hit/tot*100),q&&e.contains(q)?'中央○':'中央×']}return o},S[k]);
(out[`${w}x${h} ${k}`]??={})[n]=r}}await p.close()}
await b.close();fs.writeFileSync(process.argv[2],JSON.stringify(out,null,1));for(const k in out){console.log(k);for(const n in out[k])console.log('  ',n,JSON.stringify(out[k][n]))}})();
