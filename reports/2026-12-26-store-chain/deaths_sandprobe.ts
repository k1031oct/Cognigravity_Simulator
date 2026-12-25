/** 測定のみ：1日分の、砂絵の描画の求め（PlaceCapacityMeter の既存の数え。場所ごと）と、山の民の集まり方。使い方：ROOT=<worktree> tsx deaths_sandprobe.ts */
declare const process: { env: Record<string, string> };
/* eslint-disable @typescript-eslint/no-explicit-any */
async function main(): Promise<void> {
  const ROOT = process.env.ROOT;
  const { newEngine, fingerprint } = await import(`${ROOT}/scripts/timescale/lib.ts`);
  const { coarseIndex } = await import(`${ROOT}/src/models/SpaceTypes.ts`);
  const engine = newEngine(1001);
  const s: any = engine.getState();
  let beats = 0, det = 0, near = 0, nearDet = 0;
  const occ = new Map<number, number>(), occDet = new Map<number, number>();
  for (let b = 0; b < 240; b++) {
    for (let t = 0; t < 360; t++) engine.step(1);
    const hs = s.agents.filter((a: any) => a.species === 'highlander');
    for (const a of hs) {
      const n = hs.filter((o: any) => o !== a && Math.hypot(o.x - a.x, o.y - a.y) < 0.01).length;
      beats++; near += n;
      const p = coarseIndex(a.x, a.y);
      occ.set(p, (occ.get(p) ?? 0) + 1);
      if (a.detour) { det++; nearDet += n; occDet.set(p, (occDet.get(p) ?? 0) + 1); }
    }
  }
  const req = new Map<number, number>();
  for (const [k, n] of Object.entries(s.familyMeter.counts as Record<string, number>)) if (k.includes('砂絵:') && k.includes('押し出された記憶')) { const p = Number(k.split(':').pop()); req.set(p, (req.get(p) ?? 0) + n); }
  const total = [...req.values()].reduce((a, b) => a + b, 0);
  const top = [...req].sort((a, b) => b[1] - a[1]).slice(0, 10);
  console.log(JSON.stringify({ root: ROOT, fp: fingerprint(s), requests: total, places: req.size, top10share: top.reduce((a, [, n]) => a + n, 0) / total, top10: top.map(([p, n]) => ({ place: p, req: n, beats: occ.get(p) ?? 0, detourBeats: occDet.get(p) ?? 0 })), highlanderBeats: beats, detourBeats: det, meanNear: near / beats, meanNearDetour: det ? nearDet / det : null, placesWithBeats: occ.size }));
}
void main();
