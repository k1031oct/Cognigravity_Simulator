/**
 * 指紋だけの走行（口なしの木 base・impl）。世界の指紋に加えて、記憶・蓄積・積み・伴侶のハッシュ（ext）も100拍ごとに書く
 * 使い方: TREE=木 tsx fp.ts シード 拍 出力先.json
 */
import { writeFileSync } from 'node:fs';
import { loadTree } from './common';
import { extHash } from './ext';

declare const process: { argv: string[] };
const [seed, beats, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];

async function main(): Promise<void> {
  const T = await loadTree();
  const e = T.newEngine(seed);
  const fp: Record<number, string> = {};
  const ext: Record<number, string> = {};
  const t0 = performance.now();
  for (let i = 1; i <= beats; i++) {
    T.stepBeat(e);
    if (i % 100 === 0 || i === beats) {
      const s = e.getState();
      fp[i] = T.fingerprint(s);
      ext[i] = extHash(s);
      const sec = +((performance.now() - t0) / 1000).toFixed(1);
      console.log(JSON.stringify({ 拍: i, 指紋: fp[i], ext: ext[i], 人数: s.agents.length, 秒: sec }));
      writeFileSync(out, JSON.stringify({ seed, beats: i, seconds: sec, fingerprint: fp, ext }));
    }
  }
}
main();
