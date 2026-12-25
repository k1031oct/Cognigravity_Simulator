// raw/*.json から表を作る。使い方: node tables.mjs（harness の中で、または任意の場所から）
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAW = join(dirname(fileURLToPath(import.meta.url)), '..', 'raw');
const read = (n) => (existsSync(join(RAW, n + '.json')) ? JSON.parse(readFileSync(join(RAW, n + '.json'), 'utf8')) : null);
const SEEDS = [1598, 1000, 4242];
const PLANS = ['K0', 'K1', 'K2', 'K3', 'K4', 'K4p', 'K5', 'K6', 'C12', 'C16', 'C24'];
const f = (x, d = 1) => (x === null || x === undefined || Number.isNaN(x) ? '-' : Number(x).toFixed(d));
const pct = (a, b) => (b ? f((100 * a) / b) : '-');
const table = (head, rows) => console.log(['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n') + '\n');
const median = (v) => (v.length ? (v.length % 2 ? v[v.length >> 1] : (v[(v.length >> 1) - 1] + v[v.length >> 1]) / 2) : null);

console.log('## 検算\n');
const orig = read('original_1598');
const k0 = read('natural_K0_1598');
if (orig && k0) {
  const keys = Object.keys(orig.fingerprint);
  console.log(`(i) 元のリポジトリと K0 の写し（シード1598、${keys.length}点）：一致 ${keys.filter((k) => orig.fingerprint[k] === k0.fingerprint[k]).length}`);
  console.log('拍 300: ' + orig.fingerprint[300] + ' / ' + k0.fingerprint[300] + '、拍 1500: ' + orig.fingerprint[1500] + ' / ' + k0.fingerprint[1500]);
  const sh = read('shadow_K0_1598');
  if (sh) console.log(`影を付けた K0 の走行と元のリポジトリ：一致 ${keys.filter((k) => orig.fingerprint[k] === sh.fingerprint[k]).length}/${keys.length}\n`);
}
const checks = [...SEEDS.map((s) => `shadow_K0_${s}`), ...['K1', 'K2', 'K3', 'K5', 'K6'].map((p) => `verify_${p}_1598`)];
table(['走行', '拍', '門の番', '本体で開いた', '門の不一致', '個体×拍', '器の件数の延べ', '器の不一致', '積みの不一致', '蓄積の延べ', '蓄積の不一致'], checks.filter(read).map((n) => {
  const r = read(n), c = r.check;
  return [n, r.beats, c.gateTurns, c.gateOpenMain, c.gateMismatch, c.agentBeats, c.entries, c.containerMismatch, c.pendMismatch, c.bondEntries, c.bondMismatch];
}));

console.log('## 影の比較（本体 K0、1500拍）\n');
for (const seed of [...SEEDS, '合計']) {
  const rs = (seed === '合計' ? SEEDS : [seed]).map((s) => read(`shadow_K0_${s}`)).filter(Boolean);
  if (!rs.length) continue;
  console.log(`### シード ${seed}\n`);
  for (const dir of ['海→山', '山→海']) {
    console.log(`#### ${dir}\n`);
    table(['候補', '門の番', '記憶にあった', '割合%', '8以下', '9-12', '13-16', '17以上', '組', '遅れ平均', '遅れ中央', '未開の組', '閉じた回数', '届いた向き'], PLANS.map((p) => {
      const ds = rs.map((r) => r.shadows[p][dir]);
      const sum = (g) => ds.reduce((x, d) => x + g(d), 0);
      const delays = ds.flatMap((d) => d.delays).sort((a, b) => a - b);
      return [p, sum((d) => d.turns), sum((d) => d.known), pct(sum((d) => d.known), sum((d) => d.turns)),
        ...[0, 1, 2, 3].map((i) => `${pct(sum((d) => d.buckets[i].known), sum((d) => d.buckets[i].turns))} (${sum((d) => d.buckets[i].turns)})`),
        sum((d) => d.pairs), f(delays.length ? delays.reduce((x, y) => x + y, 0) / delays.length : null), f(median(delays)), sum((d) => d.neverOpened), sum((d) => d.closes), sum((d) => d.reached)];
    }));
  }
  table(['候補', '双方届いた組', '器の件数 平均(全)', '最大(全)', '平均(山海)', '最大(山海)', '押し出し'], PLANS.map((p) => {
    const s = rs.map((r) => r.shadows[p]);
    const sum = (g) => s.reduce((x, d) => x + g(d), 0);
    return [p, sum((d) => d.bothReached), f(sum((d) => d.size.all.sum) / sum((d) => d.size.all.n), 2), Math.max(...s.map((d) => d.size.all.max)), f(sum((d) => d.size.cross.sum) / sum((d) => d.size.cross.n), 2), Math.max(...s.map((d) => d.size.cross.max)), sum((d) => d.evicted)];
  }));
}

console.log('## 自然走行（1500拍）\n');
const NP = ['K0', 'K1', 'K2', 'K3', 'K4', 'K4p', 'K5', 'K6', 'C16'];
const sumBy = (o, pre) => Object.entries(o).filter(([k]) => k.startsWith(pre)).reduce((x, [, v]) => x + v, 0);
for (const seed of SEEDS) {
  const rows = NP.map((p) => [p, read(`natural_${p}_${seed}`)]).filter(([, r]) => r);
  if (!rows.length) continue;
  console.log(`### シード ${seed}（拍: ${[...new Set(rows.map(([, r]) => r.beats))].join(',')}）\n`);
  table(['候補', '人', '山', '海', '申出 山→海', '申出 海→山', '申出 人', '成立 山→海', '成立 海→山', '成立 人', '混血: 組/懐胎/出生', '混血出生(世界)', '門 海→山 番(開%)', '門 山→海 番(開%)', 'stepBeat 秒'], rows.map(([p, r]) => [p, r.population.human, r.population.highlander, r.population.abyssal,
    r.offers['意識直後の異種:highlander→abyssal'] ?? 0, r.offers['意識直後の異種:abyssal→highlander'] ?? 0, r.offers['人間同士:human→human'] ?? 0,
    r.consents['意識直後の異種:highlander→abyssal'] ?? 0, r.consents['意識直後の異種:abyssal→highlander'] ?? 0, r.consents['人間同士:human→human'] ?? 0,
    `${r.crossPairs.bonded}/${r.crossPairs.conceived}/${r.crossPairs.born}`, r.totalHybridsBorn,
    `${r.gate['海→山'].turns} (${pct(r.gate['海→山'].open, r.gate['海→山'].turns)})`, `${r.gate['山→海'].turns} (${pct(r.gate['山→海'].open, r.gate['山→海'].turns)})`, f(r.stepBeatMs / 1000, 0)]));
  table(['候補', '器 平均/最大(拍平均,全)', '器 平均/最大(山海)', '終了時 記憶数', '推量あり', '押し出し総数', '失った推量', '失った信頼', 'bondWith 平均', '蓄積の押し出し'], rows.map(([p, r]) => [p,
    `${f(r.perBeat.contacts.sum / r.perBeat.contacts.n, 2)}/${r.perBeat.contacts.max}`, `${f(r.perBeat.contactsCross.sum / r.perBeat.contactsCross.n, 2)}/${r.perBeat.contactsCross.max}`,
    r.end.memories, r.end.withGuess, r.lost.evictions, r.lost.guess, r.lost.trustNotDefault, f(r.perBeat.bondWith.sum / r.perBeat.bondWith.n, 3), r.causal['mate:蓄積の押し出し'] ?? 0]));
  table(['候補', ...Object.keys(rows[0][1].relationStats)], rows.map(([p, r]) => [p, ...Object.values(r.relationStats).map((v) => f(v, Number.isInteger(v) ? 0 : 1))]));
  const attn = [];
  for (const sp of ['山の民', '海の民', '人間']) for (const kind of ['主', '蓄積中の相手']) for (const v of ['見えている', '見えていない（最後に見た場所あり）', '見えていない（見た記録なし）']) {
    const k = `attn:注意対象がいたTick:${sp}:${kind}:${v}`;
    if (rows.some(([, r]) => r.causal[k])) attn.push(k);
  }
  console.log('注意対象がいた Tick\n');
  table(['種族:種類:見え', ...rows.map(([p]) => p)], attn.map((k) => [k.replace('attn:注意対象がいたTick:', ''), ...rows.map(([, r]) => r.causal[k] ?? 0)]));
}
