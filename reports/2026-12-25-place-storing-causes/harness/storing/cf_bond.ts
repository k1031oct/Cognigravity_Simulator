// 自然走行 1001 で陸に結ばれた組の拠点を、強制した場面の拠点にして往路が通るかを見る（そのまま／通れない辺なし）
import { readFileSync } from 'node:fs';
import { runScene } from './scene';
import { useGeography } from '../../src/models/Geography';
declare const process: { argv: string[] };
const mode = process.argv[2] as 'same' | 'none';
const D = JSON.parse(readFileSync(process.argv[3], 'utf8'));
for (const r of D.recs.filter((x: any) => !x.atForm.seaFeedHere)) {
  useGeography(D.seed);
  const res = runScene(D.seed, r.bond, { barriers: mode });
  const q = res.r;
  console.log(JSON.stringify({ mode, id: r.id, elev: r.atForm.elev, reached: q.reached, haul: q.haul, put: q.put, gone: q.gone, cause: q.cause, maxD: Math.round(q.maxD), detours: q.detourAll }));
}
