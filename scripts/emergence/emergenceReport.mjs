/**
 * 創発の測定・話し手への信頼・実収穫・疎な制度予期の測定（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 6章）
 *
 * 使い方: node scripts/emergence/emergenceReport.mjs [ablation|main|both] [--ticks-ablation N] [--ticks-main N] [--seeds 1000,1148] [--grid N]
 *   ablation: シード1000 × 3,000 Tick の五条件（三機構すべて無効・信頼だけ・実収穫だけ・制度予期だけ・すべて有効）
 *   main:     シード1000 / 1148 / 1296 / 1333 × 8,000 Tick、三機構すべて有効
 *   --grid N: 空間の区切りを作る人数の下限を N に上書きした条件も同じシードで走らせる（Tick 時間の比較用）
 * 並列度2（子プロセス2本）。結果は reports/<日付>-<コミット>-emergence.md に、生の数字・実行条件・未達と未接続だけを書く。
 * 評価・採用判断は書かない。
 */
import { execSync, spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';

const args = process.argv.slice(2);
const mode = args[0] && !args[0].startsWith('--') ? args[0] : 'both';
const opt = (name, d) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : d;
};
const ablationTicks = Number(opt('ticks-ablation', 3000));
const mainTicks = Number(opt('ticks-main', 8000));
const mainSeeds = opt('seeds', '1000,1148,1296,1333').split(',').map(Number);
const grid = opt('grid', null);
const PARALLEL = 2;
const BASE = 'e48e8980e428c2ced05a2c491bb2dc5099864e78';
const CONDS = [
  ['none', '三機構すべて無効'],
  ['trust', '信頼と矛盾する信念だけ有効'],
  ['returns', '実収穫だけ有効'],
  ['expectation', '制度予期だけ有効'],
  ['all', '三機構すべて有効'],
];

const git = (a) => execSync(`git ${a}`, { encoding: 'utf8' }).trim();
const jobs = [];
if (mode === 'ablation' || mode === 'both') for (const [c] of CONDS) jobs.push({ seed: 1000, ticks: ablationTicks, cond: c, set: 'ablation' });
if (mode === 'main' || mode === 'both') for (const s of mainSeeds) jobs.push({ seed: s, ticks: mainTicks, cond: 'all', set: 'main' });
if (grid !== null) for (const s of mode === 'ablation' ? [1000] : mainSeeds) jobs.push({ seed: s, ticks: mode === 'ablation' ? ablationTicks : mainTicks, cond: 'all', set: 'grid', grid });

function runJob(j) {
  return new Promise((done) => {
    const argv = ['tsx', 'scripts/emergence/runOne.ts', String(j.seed), String(j.ticks), j.cond];
    if (j.grid !== undefined) argv.push(String(j.grid));
    const p = spawn('npx', argv, { shell: true });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      const i = out.indexOf('@@RESULT@@');
      if (i < 0) done({ ...j, error: `終了コード ${code}\n${err.slice(-3000)}` });
      else done({ ...j, result: JSON.parse(out.slice(i + 10)) });
    });
  });
}

const t0 = Date.now();
const results = [];
let next = 0;
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      console.error(`開始: シード${j.seed} ${j.ticks}Tick ${j.cond}${j.grid !== undefined ? ` grid=${j.grid}` : ''}`);
      results.push(await runJob(j));
    }
  })
);
const totalSec = (Date.now() - t0) / 1000;

/* ─────────────── 書き出し ─────────────── */
const L = [];
const f = (x, d = 2) => (x === null || x === undefined ? 'n/a' : typeof x === 'number' ? (Number.isInteger(x) ? String(x) : x.toFixed(d)) : String(x));
const row = (...xs) => L.push(`| ${xs.join(' | ')} |`);
const head = (...xs) => {
  row(...xs);
  row(...xs.map(() => '---'));
};
const short = git('rev-parse --short HEAD');
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
let tsc = '未実行';
try {
  execSync('npx tsc --noEmit', { stdio: 'pipe' });
  tsc = '成功';
} catch (e) {
  tsc = `失敗\n\n\`\`\`\n${String(e.stdout ?? e).slice(0, 3000)}\n\`\`\``;
}

L.push(`# 創発の測定・話し手への信頼・実収穫・疎な制度予期 測定（${short}）`, '');
L.push(`- 指示書: docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md`);
L.push(`- 基準コード: ${BASE}`);
L.push(`- 対象コミット: ${git('rev-parse HEAD')}（作業ツリーの src・scripts の変更 ${git('status --porcelain -- src scripts') ? 'あり' : 'なし'}）`);
L.push(`- 変更ファイル（基準から）: ${git(`diff --name-only ${BASE} HEAD -- src scripts`).split('\n').filter(Boolean).join('、')}`);
L.push(`- 型チェック: ${tsc}`);
L.push(`- 実行環境: Node ${process.version}、CPU ${cpus().length}（${cpus()[0]?.model ?? '?'}）、メモリ ${(totalmem() / 2 ** 30).toFixed(1)}GB、並列度 ${PARALLEL}`);
L.push(`- 所要時間（全体）: ${totalSec.toFixed(0)}秒`, '');

const failed = results.filter((r) => r.error);
for (const r of failed) L.push(`- 失敗: シード${r.seed} ${r.cond}`, '', '```', r.error, '```', '');
const ok = results.filter((r) => r.result).sort((a, b) => a.set.localeCompare(b.set) || a.seed - b.seed || a.cond.localeCompare(b.cond));
const condLabel = Object.fromEntries(CONDS);

function sectionMain(title, rs) {
  if (rs.length === 0) return;
  L.push(`## ${title}`, '');
  head('シード', '条件', 'Tick', '人間', '山の民', '海の民', '人間の最多', '世界の終わり', '施設', '住まい', '概念 試み/命名', '協定 成立/破棄', '通訳', '仲介 会話/売買', '裁き', '科料', '免許料', '無免許', '民兵', '所要秒', 'メモリMB');
  for (const r of rs) {
    const d = r.result;
    row(d.seed, condLabel[d.cond] + (d.grid ? `（空間索引 ${d.grid}人〜）` : ''), d.ticks, d.pop.human, d.pop.highlander, d.pop.abyssal, d.maxHumanPop, d.endings, d.venues, d.dwellings, `${d.conceptsTried}/${d.conceptsNamed}`, `${d.pactsFormed}/${d.pactsBroken}`, d.interpreters, `${d.mediatedTalk}/${d.mediatedTrade}`, d.trials, f(d.finesCollected), f(d.licenseFees), d.unlicensed, d.militiaDrafted, f(d.wallMs / 1000, 0), f(d.peakMB, 0));
  }
  L.push('');
  L.push('### 創発測定器（制度別）', '');
  head('シード', '条件', '制度', '反復', '反復率/1000Tick', '異なる利用者', '異なる担い手', '対価あり', '対価なし', '対価合計', '最初', '最後', '持続', '世代越えの反復', 'ラベルのTick', 'ラベル前の反復', '反作用');
  for (const r of rs) {
    const d = r.result;
    for (const [k, t] of Object.entries(d.institutions)) {
      const span = t.firstTick >= 0 ? t.lastTick - t.firstTick : null;
      const users = k === 'concept' ? 'n/a（使われた時の利用者が分からない）' : t.users;
      const label = ['trial', 'license', 'militia'].includes(k) ? 'n/a（名前の付く仕組みがない）' : t.labelTick >= 0 ? t.labelTick : 'まだ';
      const react = Object.entries(t.reactions).map(([a, b]) => `${a} ${b}`).join('、') || '0';
      row(d.seed, d.cond, k, t.repeats, f((t.repeats / d.ticks) * 1000), users, t.carriers, t.paid, t.unpaid, f(t.payTotal), t.firstTick, t.lastTick, f(span), t.afterGen, label, t.repeatsBeforeLabel, react);
    }
  }
  L.push('', '- 第三者予期は下の予期の表（標本）。協定のラベル前の行動は「最初の協定より前の、領域をまたぐ売り買い」の数:', '');
  for (const r of rs) L.push(`  - シード${r.result.seed} ${r.result.cond}: ${r.result.crossTradesBeforePact}`);
  L.push('');

  L.push('### 話し手への信頼と二説', '');
  head('シード', '条件', '聞いた', '目撃', '記録', '独立の裏付け', '同じ話し手の反復', '目撃の見直し', '裏付け（話題別）', '外れ（話題別）', '話し手の信頼 上/下', '仲介者の信頼 上/下', '接触記憶になし', '二説を持ち始め', '切替', '三つ目で押し出し', '捨てた', '二説の平均保持Tick', '作り方 試行/失敗');
  for (const r of rs) {
    const t = r.result.trust;
    const kv = (o) => Object.entries(o).map(([a, b]) => `${a} ${b}`).join('、') || '0';
    row(r.result.seed, r.result.cond, t.heard, t.witnessed, t.fromRecord, t.independentSupport, t.sameSourceRepeat, t.witnessRepeat ?? 'n/a', kv(t.confirmed), kv(t.refuted), `${t.speakerUp}/${t.speakerDown}`, `${t.mediatorUp}/${t.mediatorDown}`, t.noContact, t.secondHeld, t.switched, t.thirdEvicted, t.dropped, t.twoHeldEnded ? f(t.twoHeldTicks / t.twoHeldEnded, 1) : 'n/a', `${t.recipeTried}/${t.recipeFailed}`);
  }
  L.push('');
  head('シード', '条件', 'Tick', '今信じている説', '二説を持つ', '聞いた説の確信の平均', '同じ説の客観的な正確さの平均', '差（確信−正確さ）', '信頼の動いた接触記憶', '信頼の分布 0-.2/.2-.4/.4-.6/.6-.8/.8-1');
  for (const r of rs) {
    for (const s of r.result.samples) {
      const b = s.beliefs;
      const n = b.heardHeld;
      row(r.result.seed, r.result.cond, s.tick, b.held, b.twoStories, n ? f(b.confSum / n, 3) : 'n/a', n ? f(b.fidSum / n, 3) : 'n/a', n ? f((b.confSum - b.fidSum) / n, 3) : 'n/a', s.trust.moved, s.trust.hist.join('/'));
    }
  }
  L.push('');

  L.push('### 実収穫（終了時に生きている人の技能ごとの要約）', '');
  head('シード', '条件', '技能', '人', '試行', '成功率', '食料/巡', '塩貨/巡', '素材/巡', 'Tick/巡', '被害', '未払い・売れ残り・相手不在');
  for (const r of rs) {
    for (const [k, s] of Object.entries(r.result.skills)) {
      const p = s.people;
      row(r.result.seed, r.result.cond, k, p, s.tries, f(s.ok / p, 3), f(s.food / p, 3), f(s.coin / p, 3), f(s.mat / p, 3), f(s.ticks / p, 1), f(s.harm / p, 3), f(s.miss / p, 3));
    }
  }
  L.push('');
  head('シード', '条件', '一巡りの記録', '経路別', '倍率が効いた', '下限', '上限', '倍率で選んだ職が変わった');
  for (const r of rs) {
    const x = r.result.returns;
    row(r.result.seed, r.result.cond, x.rounds, Object.entries(x.byRoute).map(([a, b]) => `${a} ${b}`).join('、') || '0', x.factorApplied, x.factorAtMin, x.factorAtMax, x.choiceChanged);
  }
  L.push('');
  head('シード', '条件', '海の民の食料内訳', '海の民の武具/防具/人数', '巣への襲撃（残る場所の履歴）', '狩りの試み（種族別）', '職の人数');
  for (const r of rs) {
    const d = r.result;
    row(d.seed, d.cond, Object.entries(d.abyssalFood).map(([a, b]) => `${a} ${f(b, 1)}`).join('、'), `${d.abyssalArmed.weapon}/${d.abyssalArmed.armor}/${d.abyssalArmed.of}`, d.denRaids, Object.entries(d.hunts).map(([a, b]) => `${a} ${b}`).join('、'), Object.entries(d.jobs).map(([a, b]) => `${a} ${b}`).join('、'));
  }
  L.push('');

  L.push('### 制度予期', '');
  head('シード', '条件', '作った', '強めた', '押し出し', '利用', '目撃', '正当性 上', '正当性 下', '制裁予期 上', '担い手不在', '届かない担い手', '予期で選んだ', '予期なしで選んだ', '免許 予期で守った/守らなかった', '長の交代', '組織の消滅');
  for (const r of rs) {
    const e = r.result.expectation;
    const kv = (o) => Object.entries(o).map(([a, b]) => `${a} ${b}`).join('、') || '0';
    row(r.result.seed, r.result.cond, e.formed, e.strengthened, e.evicted, kv(e.used), kv(e.watched), kv(e.legitUp), kv(e.legitDown), kv(e.sanctionUp), kv(e.holderGone), e.outOfReach, kv(e.pickedByExpectation), kv(e.pickedByW), `${e.licenseFlippedComply}/${e.licenseFlippedDefy}`, e.leaderChanged, e.orgGone);
  }
  L.push('');
  head('シード', '条件', 'Tick', '役割', '予期の件数', '持つ人', '第三者予期を持つ人');
  for (const r of rs) for (const s of r.result.samples) for (const [k, v] of Object.entries(s.expectations)) row(r.result.seed, r.result.cond, s.tick, k, v.total, v.holders, v.thirdParty);
  L.push('');

  L.push('### 崩壊と継承（500 Tick ごとの標本と最後の標本）', '');
  head('シード', '条件', 'Tick', '人口 人/山/海', '現れた 人/山/海', '消えた 人/山/海', '年齢中央 人/山/海', '最大世代', '技能保持者(0.3〜)', '母語別', '橋渡し', '通訳予期', '接触記憶', '取引台帳', '協定 生/破', '記録', '食料 生/保存', '素材', '潮', '道', '施設', '住まい', '洞窟・穴', '廃墟', '廃れた領域', '概念 試行/定着/廃れ/担い手なし');
  for (const r of rs) {
    for (const s of r.result.samples) {
      const t3 = (o) => `${f(o.human, 2)}/${f(o.highlander, 2)}/${f(o.abyssal, 2)}`;
      const holders = Object.entries(s.skillHolders).map(([a, b]) => `${a} ${b}`).join('、');
      row(r.result.seed, r.result.cond, s.tick, t3(s.pop), t3(s.appeared), t3(s.vanished), t3(s.ageMedian), s.maxGeneration, holders, s.tongue.join('/'), s.bridges, s.interpretExpectations, s.contacts, s.ledgerEntries, `${s.pactsAlive}/${s.pactsBroken}`, s.records, `${f(s.food.raw, 1)}/${f(s.food.preserved, 1)}`, f(s.materials, 1), f(s.tideLevel, 2), s.roads, s.venues, s.dwellings, s.caves, s.ruins, s.territoriesRuined, `${s.concepts.trial}/${s.concepts.established}/${s.concepts.abandoned}/${s.concepts.orphaned}`);
    }
  }
  L.push('');
  L.push('- 保持者が0になった技能（標本ごとの回数）:', '');
  for (const r of rs) L.push(`  - シード${r.result.seed} ${r.result.cond}: ${Object.entries(r.result.skillsLost).map(([a, b]) => `${a} ${b}`).join('、') || 'なし'}`);
  L.push('');

  L.push('### Tick 時間（歴史計算のみ。描画は含まない）', '');
  head('シード', '条件', '区間', '中央値ms', '95%ms', '最大ms', '人口 最小/平均/最大');
  for (const r of rs) {
    for (const [k, w] of Object.entries(r.result.tickTime)) {
      if (!w) continue;
      row(r.result.seed, r.result.cond + (r.result.grid ? ` grid=${r.result.grid}` : ''), `${k}（${w.from}〜${w.to}）`, f(w.median), f(w.p95), f(w.max), `${w.popMin}/${f(w.popMean, 0)}/${w.popMax}`);
    }
  }
  L.push('');

  L.push('### 上限の確認', '');
  head('シード', '条件', '標本数', '接触記憶>8', '説>2（標本）', '説>2（終了時）', '予期>12', '技能要約>技能数', '接触記憶の最大', '予期の最大');
  for (const r of rs) {
    const c = r.result.caps;
    row(r.result.seed, r.result.cond, c.checks, c.contactsOver, c.storiesOver, c.storiesOverAtEnd, c.expectationsOver, c.skillSummaryOver, c.contactsMax, c.expectMax);
  }
  L.push('');
}

sectionMain(`アブレーション（シード1000 × ${ablationTicks} Tick）`, ok.filter((r) => r.set === 'ablation'));
sectionMain(`本測定（${mainSeeds.length}シード × ${mainTicks} Tick、三機構すべて有効）`, ok.filter((r) => r.set === 'main'));
sectionMain('空間索引の条件を変えた比較', ok.filter((r) => r.set === 'grid'));

L.push('## 未接続・取れなかった値', '');
L.push('- 実収穫：個人の採取（職でない採取の旅）、伐採・鋳造・保存（領域の合計で動く経路）、牧畜の素材、運搬の買い出し（自分の買い物）は一巡りに接続していない。');
L.push('- 実収穫の被害：毒（塩化・霧化）と道具の破損は数えていない（傷を負ったティックだけ）。');
L.push('- 制度予期：治療はつないでいない。民兵は測定器で数えるだけ。');
L.push('- 概念：使われた時の利用者は分からないため n/a。担い手は終了時の実体の担い手の数。');
L.push('- 裁き・免許・民兵：名前のラベルが付く仕組みがないため、ラベルの Tick は n/a。');
L.push('- 比較用の基準レポート（同じ4シード×8,000 Tick）の主要数字は、このスクリプトでは引いていない。');
L.push('- 計算量：変更前（基準コード）との同じ環境での Tick 時間の比較はこのスクリプトでは走らせていない。');
L.push('');

mkdirSync('reports', { recursive: true });
const path = `reports/${date}-${short}-emergence.md`;
writeFileSync(path, L.join('\n'));
console.error(`書き出し: ${path}`);
