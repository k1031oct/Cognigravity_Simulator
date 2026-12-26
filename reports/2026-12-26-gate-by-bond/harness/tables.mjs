// raw/*.json から表を作る。使い方: node tables.mjs > ../raw/tables.txt
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAW = join(dirname(fileURLToPath(import.meta.url)), '..', 'raw');
const OLD = join(RAW, '..', '..', '2026-12-25-contact-memory-designs', 'raw');
const read = (n, d = RAW) => (existsSync(join(d, n + '.json')) ? JSON.parse(readFileSync(join(d, n + '.json'), 'utf8')) : null);
const SEEDS = [1598, 1000, 4242];
const f = (x, d = 1) => (x === null || x === undefined || !Number.isFinite(Number(x)) ? '-' : Number(x).toFixed(d));
const pct = (a, b) => (b ? f((100 * a) / b) : '-');
const frac = (a, b) => `${a}/${b} (${pct(a, b)}%)`;
const sum = (v) => v.reduce((x, y) => x + y, 0);
const q = (v, p) => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  return s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i - Math.floor(i));
};
const dist = (v) => (v.length ? [0, 0.25, 0.5, 0.75, 1].map((p) => f(q(v, p))).join(' / ') + `（平均 ${f(sum(v) / v.length)}）` : '-');
const table = (head, rows) => console.log(['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n') + '\n');
const match = (a, b, key = 'fingerprint') => {
  if (!a || !b) return '未取得';
  const keys = Object.keys(a[key]).filter((k) => k in b[key]);
  return `${keys.filter((k) => a[key][k] === b[key][k]).length}/${keys.length}`;
};

console.log(`# 定義
- 門の番：門（接触の記憶／蓄積の記録）以外の蓄積の条件が全部そろった本人の番（意識直後の異種）。海→山＝海の民の番、山→海＝山の民の番
- 開いた番：門が開いて蓄積した番（K0＝contacts に相手がいる。K4＝contacts か bondWith にいる）
- 組：（山の民の id, 海の民の id）。門の番が一度でもあった組
- 片側だけの蓄積（組）：終わりまでに蓄積があった組のうち、蓄積が片側だけの組。（組×拍）：門の番のあった組×拍のうち、その拍に片側だけが蓄積した拍
- 最初の申し出：組ごとに最初の申し出（記録に offer が初めて書かれた番）の時点。申し出た側の蓄積 v と、相手側の蓄積（v×exp(-経過/1000)。記録がなければ 0）
- 成立：同意した番。蓄積は bondWith が空にされる直前の値（intent の口）。最初の門の番＝どちらかの側の最初の番
- 成立しなかった申し出：申し出があって終わりまで成立しなかった組（とその申し出の回数）
- 記録だけの番：contacts に相手がおらず bondWith にいる番（K4 では開いた番、K0 では閉じたままの番）
- 分布の欄は 最小 / 25% / 中央 / 75% / 最大
`);

console.log('## 検算\n');
table(['比較', ...SEEDS.map(String)], [
  ['指紋：oldhook K0（今回） vs 前回 raw/shadow_K0', ...SEEDS.map((s) => match(read(`oldhook_K0_${s}`), read(`shadow_K0_${s}`, OLD)))],
  ...['K0', 'K4', 'K4p'].map((p) => [`影 ${p} の要約が前回と完全一致（oldhook K0）`, ...SEEDS.map((s) => {
    const a = read(`oldhook_K0_${s}`), b = read(`shadow_K0_${s}`, OLD);
    if (!a || !b || a.beats !== b.beats) return '未取得';
    return JSON.stringify(a.shadows[p]) === JSON.stringify(b.shadows[p]) ? '一致' : '不一致';
  })]),
  ['指紋：hook K0 vs base（口なし 2ddd740）', ...SEEDS.map((s) => match(read(`hook_K0_${s}`), read(`base_${s}`)))],
  ['記憶ハッシュ：hook K0 vs base', ...SEEDS.map((s) => match(read(`hook_K0_${s}`), read(`base_${s}`), 'ext'))],
  ['指紋：hook K4 vs impl（口なし 868c057）', ...SEEDS.map((s) => match(read(`hook_K4_${s}`), read(`impl_${s}`)))],
  ['記憶ハッシュ：hook K4 vs impl', ...SEEDS.map((s) => match(read(`hook_K4_${s}`), read(`impl_${s}`), 'ext'))],
  ['指紋：impl vs impl（2回目）', ...SEEDS.map((s) => match(read(`impl_${s}`), read(`impl_${s}_again`)))],
  ['記憶ハッシュ：impl vs impl（2回目）', ...SEEDS.map((s) => match(read(`impl_${s}`), read(`impl_${s}_again`), 'ext'))],
  ['指紋：hook K0 vs hook K4（参考。変更で世界が変わる点）', ...SEEDS.map((s) => match(read(`hook_K0_${s}`), read(`hook_K4_${s}`)))],
]);

console.log('### 影と本体の突き合わせ\n');
const RUNS = ['oldhook_K0', 'hook_K0', 'hook_K4'].flatMap((p) => SEEDS.map((s) => `${p}_${s}`)).filter((n) => read(n));
table(['走行', '拍', '門の番', '本体で開いた', '門の不一致', '個体×拍', '器の延べ', '器の不一致', '積みの不一致', '蓄積の延べ', '蓄積の不一致'], RUNS.map((n) => {
  const r = read(n), c = r.check;
  return [n, r.beats, c.gateTurns, c.gateOpenMain, c.gateMismatch, c.agentBeats, c.entries, c.containerMismatch, c.pendMismatch, c.bondEntries, c.bondMismatch];
}));

console.log('## 影の比較（同じ入力。開いた／覚えていた割合%（known/turns））\n');
for (const run of ['oldhook_K0', 'hook_K0', 'hook_K4']) {
  console.log(`### 本体 ${run}\n`);
  const rows = [];
  for (const seed of [...SEEDS, '合計']) {
    const rs = (seed === '合計' ? SEEDS : [seed]).map((s) => read(`${run}_${s}`)).filter(Boolean);
    if (!rs.length) continue;
    for (const dir of ['海→山', '山→海']) rows.push([seed, dir, ...['K0', 'K4', 'K4p'].map((p) => {
      const k = sum(rs.map((r) => r.shadows[p][dir].known)), t = sum(rs.map((r) => r.shadows[p][dir].turns));
      return `${pct(k, t)} (${k}/${t})`;
    }), ...['K0', 'K4'].map((p) => sum(rs.map((r) => r.shadows[p].bothReached)))]);
  }
  table(['シード', '向き', 'K0', 'K4', 'K4p', '双方届いた組 K0', 'K4'], rows);
}

console.log('## 自然走行（変更前＝hook K0、変更後＝hook K4。1500拍）\n');
const groups = [];
for (const seed of [...SEEDS, '合計']) {
  for (const [label, p] of [['前', 'K0'], ['後', 'K4']]) {
    const rs = (seed === '合計' ? SEEDS : [seed]).map((s) => read(`hook_${p}_${s}`)).filter(Boolean);
    if (rs.length) groups.push({ name: `${seed} ${label}`, rs, pairs: rs.flatMap((r) => r.natural.pairs.map((x) => ({ ...x, seed: r.seed }))), n: (g) => sum(rs.map((r) => g(r.natural))) });
  }
}
console.log('取得した拍: ' + SEEDS.flatMap((s) => ['K0', 'K4'].map((p) => `${p}_${s}=${read(`hook_${p}_${s}`)?.beats ?? '未'}`)).join(', ') + '\n');
const row = (label, g) => [label, ...groups.map(g)];
const head = ['指標', ...groups.map((g) => g.name)];
const T = (g, i, k) => sum(g.pairs.map((p) => p.side[i][k]));
const added = (g) => g.pairs.filter((p) => p.side[0].adds || p.side[1].adds);

console.log('### 人口・成立・申し出\n');
table(head, [
  ...['highlander', 'abyssal', 'human'].map((sp) => row(`人口 ${sp}`, (g) => g.n((n) => n.population[sp]))),
  row('門の番のあった組', (g) => g.pairs.length),
  row('うち両側に番', (g) => g.pairs.filter((p) => p.side[0].turns && p.side[1].turns).length),
  row('申し出 海→山', (g) => g.n((n) => n.offers[0])),
  row('申し出 山→海', (g) => g.n((n) => n.offers[1])),
  row('うちその番に相手が覚えた 海→山', (g) => g.n((n) => n.offersSeen[0])),
  row('うちその番に相手が覚えた 山→海', (g) => g.n((n) => n.offersSeen[1])),
  row('同意 海→山（海が同意）', (g) => g.n((n) => n.consents[0])),
  row('同意 山→海（山が同意）', (g) => g.n((n) => n.consents[1])),
  row('形成した組（世界の記録）', (g) => g.n((n) => n.crossPairs.bonded)),
  row('懐胎した組', (g) => g.n((n) => n.crossPairs.conceived)),
  row('出生のあった組', (g) => g.n((n) => n.crossPairs.born)),
  row('混血出生（世界の総数）', (g) => g.n((n) => n.totalHybridsBorn)),
  row('人間同士の申し出/同意', (g) => `${g.n((n) => n.human.offers)}/${g.n((n) => n.human.consents)}`),
  row('申し出のあった組', (g) => g.pairs.filter((p) => p.firstOffer).length),
  row('成立しなかった申し出の組', (g) => g.pairs.filter((p) => p.firstOffer && !p.formed).length),
  row('その組の申し出の回数', (g) => sum(g.pairs.filter((p) => !p.formed).map((p) => p.offers[0] + p.offers[1]))),
  row('うち終了時に山がいない', (g) => g.pairs.filter((p) => p.firstOffer && !p.formed && !p.end.hAlive).length),
  row('うち終了時に海がいない', (g) => g.pairs.filter((p) => p.firstOffer && !p.formed && !p.end.aAlive).length),
  row('うち終了時にどちらかが別の相手と伴侶', (g) => g.pairs.filter((p) => p.firstOffer && !p.formed && (p.end.hPartnered || p.end.aPartnered)).length),
  row('うち終了時の山が意識直後でない', (g) => g.pairs.filter((p) => p.firstOffer && !p.formed && p.end.hAlive && p.end.hGenesis !== 'conscious').length),
  row('蓄積の直後に記録が押し出されていた番', (g) => g.n((n) => n.pushedAtAdd)),
]);

console.log('### 門\n');
table(head, [
  ...[0, 1].flatMap((i) => {
    const d = ['海→山', '山→海'][i];
    return [
      row(`開いた番/門の番 ${d}`, (g) => frac(T(g, i, 'open'), T(g, i, 'turns'))),
      row(`組ごとの開いた割合の平均% ${d}`, (g) => { const v = g.pairs.filter((p) => p.side[i].turns).map((p) => (100 * p.side[i].open) / p.side[i].turns); return `${f(sum(v) / v.length)}（${v.length}組）`; }),
      row(`一度も開かなかった組 ${d}`, (g) => frac(g.pairs.filter((p) => p.side[i].turns && !p.side[i].open).length, g.pairs.filter((p) => p.side[i].turns).length)),
      row(`記録だけの番/門の番 ${d}`, (g) => frac(g.n((n) => n.bondOnly[i].turns), T(g, i, 'turns'))),
      row(`記録だけの番のうち本人がその番に推量を使えなかった ${d}`, (g) => frac(g.n((n) => n.bondOnly[i].noMyGuess), g.n((n) => n.bondOnly[i].turns))),
      row(`記録だけの番のうち門の時点の接触の記憶に推量がない ${d}`, (g) => frac(g.n((n) => n.bondOnly[i].noContactGuess), g.n((n) => n.bondOnly[i].turns))),
    ];
  }),
]);

console.log('### 片側だけの蓄積\n');
table(head, [
  row('蓄積があった組', (g) => added(g).length),
  row('片側だけの組（終わりまで）', (g) => frac(added(g).filter((p) => !p.side[0].adds || !p.side[1].adds).length, added(g).length)),
  row('　海の側だけ蓄積', (g) => added(g).filter((p) => !p.side[1].adds).length),
  row('　山の側だけ蓄積', (g) => added(g).filter((p) => !p.side[0].adds).length),
  row('片側だけの組のうち、他方の側に門の番はあった', (g) => added(g).filter((p) => (!p.side[0].adds && p.side[0].turns) || (!p.side[1].adds && p.side[1].turns)).length),
  row('組×拍（門の番あり）', (g) => g.n((n) => n.pairBeats.total)),
  row('片側だけが蓄積した拍', (g) => { const t = g.n((n) => n.pairBeats.total); return frac(g.n((n) => n.pairBeats.bothTurns_one + n.pairBeats.oneTurn_open), t); }),
  row('　両側に番・片側だけ開いた', (g) => g.n((n) => n.pairBeats.bothTurns_one)),
  row('　片側だけに番・開いた', (g) => g.n((n) => n.pairBeats.oneTurn_open)),
  row('両側が蓄積した拍', (g) => g.n((n) => n.pairBeats.bothTurns_both)),
  row('両側に番・どちらも開かず', (g) => g.n((n) => n.pairBeats.bothTurns_none)),
  row('片側だけに番・開かず', (g) => g.n((n) => n.pairBeats.oneTurn_none)),
]);

console.log('### 最初の申し出の時点（組ごと）\n');
table(head, [
  row('組の数', (g) => g.pairs.filter((p) => p.firstOffer).length),
  row('最初の申し出が海→山', (g) => g.pairs.filter((p) => p.firstOffer?.dir === '海→山').length),
  row('最初の申し出が山→海', (g) => g.pairs.filter((p) => p.firstOffer?.dir === '山→海').length),
  row('申し出た側の蓄積', (g) => dist(g.pairs.filter((p) => p.firstOffer).map((p) => p.firstOffer.own))),
  row('相手側の蓄積', (g) => dist(g.pairs.filter((p) => p.firstOffer).map((p) => p.firstOffer.other))),
  row('相手側が 0', (g) => g.pairs.filter((p) => p.firstOffer && p.firstOffer.other === 0).length),
  row('相手側が 20 未満（0 を含む）', (g) => g.pairs.filter((p) => p.firstOffer && p.firstOffer.other < 20).length),
  ...['海→山', '山→海'].flatMap((d) => [
    row(`${d}で始まった組の相手側の蓄積`, (g) => dist(g.pairs.filter((p) => p.firstOffer?.dir === d).map((p) => p.firstOffer.other))),
    row(`${d}で始まった組の相手側が 0／20未満`, (g) => { const v = g.pairs.filter((p) => p.firstOffer?.dir === d); return `${v.filter((p) => p.firstOffer.other === 0).length}／${v.filter((p) => p.firstOffer.other < 20).length}（${v.length}組）`; }),
  ]),
]);

console.log('### 形成した組：まとめ\n');
const formed = (g) => g.pairs.filter((p) => p.formed).map((p) => p.formed);
table(head, [
  row('組の数', (g) => formed(g).length),
  row('最初の門の番の拍', (g) => dist(formed(g).map((x) => x.firstTurn))),
  row('成立の拍', (g) => dist(formed(g).map((x) => x.tick))),
  row('最初の門の番→成立の拍数', (g) => dist(formed(g).map((x) => x.beatsToForm))),
  row('門の番 海→山（成立まで）', (g) => dist(formed(g).map((x) => x.turns[0]))),
  row('開いた番 海→山', (g) => dist(formed(g).map((x) => x.open[0]))),
  row('門の番 山→海', (g) => dist(formed(g).map((x) => x.turns[1]))),
  row('開いた番 山→海', (g) => dist(formed(g).map((x) => x.open[1]))),
  row('成立時の海の蓄積', (g) => dist(formed(g).map((x) => x.bond[0]))),
  row('成立時の山の蓄積', (g) => dist(formed(g).map((x) => x.bond[1]))),
  row('両側が一度は20に届いた組', (g) => formed(g).filter((x) => x.first20[0] >= 0 && x.first20[1] >= 0).length),
  row('全組のうち両側が一度は20に届いた組', (g) => g.pairs.filter((p) => p.side[0].first20 >= 0 && p.side[1].first20 >= 0).length),
]);

console.log('### 形成した組：一覧（-1＝なし）\n');
const list = [];
for (const s of SEEDS) for (const [label, p] of [['前', 'K0'], ['後', 'K4']]) {
  const r = read(`hook_${p}_${s}`);
  for (const x of (r?.natural.pairs ?? []).filter((x) => x.formed).sort((a, b) => a.formed.tick - b.formed.tick)) {
    const m = x.formed;
    list.push([s, label, `${x.h}-${x.a}`, m.firstTurn, m.firstAdd.join(' / '), m.first20.join(' / '), m.tick, m.beatsToForm, m.turns.join(' / '), m.open.join(' / '), m.bond.map((v) => f(v)).join(' / '), m.consenter]);
  }
}
table(['シード', '前後', '山-海', '最初の門の番', '最初の蓄積 海/山', '20到達 海/山', '成立', '拍数', '門の番 海/山', '開いた番 海/山', '成立時の蓄積 海/山', '同意した側'], list);

console.log('### relationStats・記憶\n');
const keys = Object.keys(groups[0]?.rs[0].natural.relationStats ?? {});
table(head, [
  row('終了時の接触の記憶の件数', (g) => g.n((n) => n.end.memories)),
  row('うち推量を持つ', (g) => g.n((n) => n.end.withGuess)),
  row('終了時の蓄積の記録の件数', (g) => g.n((n) => n.end.bondRecords)),
  row('mate:蓄積の押し出し', (g) => g.n((n) => n.causal['mate:蓄積の押し出し'] ?? 0)),
  ...keys.map((k) => row(`relationStats.${k}`, (g) => { const v = g.n((n) => n.relationStats[k]); return Number.isInteger(v) ? v : f(v); })),
]);
