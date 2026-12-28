/** 自然走行：日ごとの指紋と、登る前の身体の反抗者の表示の数え（src は変えない）。引数：木の根 シード 日数 */
const [root, seed, days] = process.argv.slice(2);
const { newEngine, fingerprint } = await import(`${root}/scripts/timescale/lib.ts`);
const { runBeats } = await import(`${root}/scripts/timescale/clock.ts`);
const { bodyTermsOf, atFeedBand } = await import(`${root}/src/models/BodyTerms.ts`);
const e = newEngine(+seed); const s = e.getState();
const n: Record<string, number> = {}; const t0 = Date.now(); let h = 0;
for (let d = 1; d <= +days; d++) {
  for (let b = 0; b < 240; b++) {
    runBeats(e, 1);
    for (const a of e.getState().agents) {
      // 表示の言葉（stranded と apart）だけをそろえ、意図・残留のカウント・行き先も含めた照合値
      const c = a.cycleState === 'apart' ? 'stranded' : a.cycleState;
      const t = `${a.id},${c},${a.isRebel},${a.genesis},${a.intent},${a.strandedCycles},${a.motion?.target?.x},${a.motion?.target?.y},${a.x},${a.y};`;
      for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
      if (a.isRebel && a.species !== 'human' && a.genesis !== 'climbed') { const k = `${a.genesis}:${a.cycleState}:${atFeedBand(bodyTermsOf(a), a) ? '帯の中' : '帯の外'}`; n[k] = (n[k] ?? 0) + 1; }
    }
  }
  const st = e.getState();
  console.log(`${d}日 拍${st.tick} 人数${st.agents.length} 指紋 ${fingerprint(st)} 広い照合値 ${(h >>> 0).toString(16)} 登る前の反抗者の人×拍 ${JSON.stringify(n)}`);
  console.error(d, Math.round((Date.now() - t0) / 1000));
}
