/**
 * 2026-12-25 の切り分けの実走で自然に成立した16組（A-23d2799 の9組と A-ff01476 の7組）の写しを読む。pairs16.ts と overlap.ts の共通
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { deserialize } from 'node:v8';
import { fileURLToPath } from 'node:url';

export const VERSIONS = ['A-23d2799', 'A-ff01476'] as const;

export interface Snapshot {
  tick: number;
  f: Record<string, unknown>;
  m: Record<string, unknown>;
  shiohakuNodes: unknown;
  sites: { id: number }[];
}
export interface PairRecord {
  version: string;
  seed: number;
  pair: string;
  key: string;
  snap: Snapshot;
}

export function loadPairs(): PairRecord[] {
  return VERSIONS.flatMap((version) => {
    const path = fileURLToPath(new URL(`../../2026-12-25-unseparated-pairs/raw/${version}/summary.json.gz`, import.meta.url));
    const A = JSON.parse(gunzipSync(readFileSync(path)).toString('utf8')) as { seed: number; formations: { pair: string; snapshot: { b64: string } }[] };
    return A.formations.map((r) => ({ version, seed: A.seed, pair: r.pair, key: `${version}:${r.pair}`, snap: deserialize(Buffer.from(r.snapshot.b64, 'base64')) as Snapshot }));
  });
}
