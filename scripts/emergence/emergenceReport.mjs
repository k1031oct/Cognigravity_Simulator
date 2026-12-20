/**
 * 創発の測定（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 6章、
 * docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 7章）
 *
 * 使い方: node scripts/emergence/emergenceReport.mjs [ablation|main|grid|base|all ...] [--ticks-ablation N] [--ticks-main N] [--ticks-grid N] [--seeds 1000,1148]
 *   ablation: 4シード（1000 / 1148 / 1296 / 1333）× 3,000 Tick の五条件（三機構すべて無効・信頼だけ・実収穫だけ・制度予期だけ・すべて有効）
 *   main:     4シード × 8,000 Tick、三機構すべて有効。前レポート（b8f31c3 の reports/2026-12-14-0dc0c58-emergence.md）の主要数字を同じ表に並べる
 *   grid:     空間索引の一致確認（gridCheck.ts：既定の人数下限と0人から索引を使う条件の状態ハッシュ、問い合わせごとの監査）。
 *             全シードで状態が一致した時だけ、0人から索引を使う条件の Tick 時間（監査なし）を測って並べる
 *   base:     基準コード e48e898 を git worktree に出し、同じ環境で4シード × 8,000 Tick の主要数字と Tick 時間を測る
 *   all:      上の四つすべて
 * 並列度2（子プロセス2本）。結果は reports/<日付>-<コミット>-emergence-fix.md に、生の数字・実行条件・未達と未接続だけを書く。
 * 同じ内容を reports/latest.md にも書く（docs/human-emergence-causal-repair-spec-2026-12-14.md 事前整理）。
 * 評価・採用判断は書かない。
 */
import { execSync, spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readFileSync, copyFileSync, symlinkSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { sectionAttention } from './attentionSection.mjs';
import { sectionBaseBuild } from './baseBuildSection.mjs';
import { sectionFamily } from './familySection.mjs';
import { sectionThreat } from './threatSection.mjs';
import { sectionThreatSide } from './threatSideSection.mjs';
import { sectionSocialRemainder } from './socialRemainderSection.mjs';
import { sectionCopresence } from './copresenceSection.mjs';
import { sectionPerceptionClosure } from './perceptionClosureSection.mjs';
import { sectionStage1Economy } from './stage1EconomySection.mjs';
import { sectionLandShare } from './landShareSection.mjs';
import { sectionOwnDayDecay } from './ownDayDecaySection.mjs';
import { sectionVenueOwnTime } from './venueOwnTimeSection.mjs';
import { sectionMerchantExchange } from './merchantExchangeSection.mjs';
import { sectionWorkBench } from './workBenchSection.mjs';
import { sectionPatrol } from './patrolSection.mjs';
import { sectionTertiaryReceiver } from './tertiaryReceiverSection.mjs';
import { sectionSocialOrg } from './socialOrgSection.mjs';
import { sectionThreatSpace } from './threatSpaceSection.mjs';
import { sectionInfoLearn } from './infoLearnSection.mjs';
import { sectionIndividual } from './individualSection.mjs';
import { sectionJudgment } from './judgmentSection.mjs';
import { sectionKirimizu } from './kirimizuSection.mjs';
import { sectionMateConsent } from './mateConsentSection.mjs';
import { sectionWInference } from './wInferenceSection.mjs';
import { sectionPlaceCapacity } from './placeCapacitySection.mjs';
import { sectionOwnGoods } from './ownGoodsSection.mjs';
import { sectionHandOff } from './handOffSection.mjs';
import { sectionChildVoiceRaw } from './childVoiceRawSection.mjs';
import { sectionChildVoiceResponder } from './childVoiceResponderSection.mjs';
import { sectionNativeOrigin } from './nativeOriginSection.mjs';
import { sectionMiningSkirmish } from './miningSkirmishSection.mjs';
import { sectionUpbringing } from './upbringingSection.mjs';

const args = process.argv.slice(2);
const modes = new Set(args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))));
if (modes.size === 0 || modes.has('all')) for (const m of ['ablation', 'main', 'grid', 'base']) modes.add(m);
const opt = (name, d) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : d;
};
const ablationTicks = Number(opt('ticks-ablation', 3000));
const mainTicks = Number(opt('ticks-main', 8000));
const gridTicks = Number(opt('ticks-grid', 3000));
const seeds = opt('seeds', '1000,1148,1296,1333').split(',').map(Number);
const PARALLEL = 2;
// 基準コード（--base で変える。第1段階以降は bfff56d）
// --base は「,」区切りで複数を並べられる（例 --base bfff56d,9f37132）。最初のものを差分の起点にする
const BASES = opt('base', 'e48e8980e428c2ced05a2c491bb2dc5099864e78').split(',').map((b) => execSync(`git rev-parse ${b}`, { encoding: 'utf8' }).trim());
const BASE = BASES[0];
// レポートの名前（--tag。既定は emergence-fix）と指示書
const TAG = opt('tag', 'emergence-fix');
const SPEC = opt('spec', 'docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md');
const PREV = { commit: 'b8f31c3', report: 'reports/2026-12-14-0dc0c58-emergence.md' };
const CONDS = [
  ['none', '三機構すべて無効'],
  ['trust', '信頼と矛盾する信念だけ有効'],
  ['returns', '実収穫だけ有効'],
  ['expectation', '制度予期だけ有効'],
  ['all', '三機構すべて有効'],
];

const git = (a) => execSync(`git ${a}`, { encoding: 'utf8' }).trim();
const baseDirOf = (b) => resolve(`.base-worktree-${b.slice(0, 7)}`);
if (modes.has('base')) {
  // 基準コードの worktree（node_modules は今のものを使う）。baseRun.ts を写して走らせる
  for (const b of BASES) {
    const baseDir = baseDirOf(b);
    if (!existsSync(baseDir)) git(`worktree add --detach ${baseDir} ${b}`);
    mkdirSync(`${baseDir}/scripts/emergence`, { recursive: true });
    copyFileSync('scripts/emergence/baseRun.ts', `${baseDir}/scripts/emergence/baseRun.ts`);
    if (!existsSync(`${baseDir}/node_modules`)) symlinkSync(resolve('node_modules'), `${baseDir}/node_modules`, 'dir');
  }
}
const jobs = [];
if (modes.has('ablation')) for (const sd of seeds) for (const [c] of CONDS) jobs.push({ seed: sd, ticks: ablationTicks, cond: c, set: 'ablation' });
if (modes.has('main')) for (const sd of seeds) jobs.push({ seed: sd, ticks: mainTicks, cond: 'all', set: 'main' });
if (modes.has('grid')) for (const sd of seeds) jobs.push({ seed: sd, ticks: gridTicks, cond: 'all', set: 'gridcheck', script: 'scripts/emergence/gridCheck.ts', argv: [sd, gridTicks] });
if (modes.has('base')) for (const b of BASES) for (const sd of seeds) jobs.push({ seed: sd, ticks: mainTicks, cond: 'base', set: 'base', base: b, script: 'scripts/emergence/baseRun.ts', argv: [sd, mainTicks], cwd: baseDirOf(b) });

function runJob(j) {
  return new Promise((done) => {
    const argv = j.script ? ['tsx', j.script, ...j.argv.map(String)] : ['tsx', 'scripts/emergence/runOne.ts', String(j.seed), String(j.ticks), j.cond];
    if (j.grid !== undefined) argv.push(String(j.grid));
    const p = spawn('npx', argv, { shell: true, cwd: j.cwd ?? process.cwd() });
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
async function runAll(list) {
  let next = 0;
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (next < list.length) {
        const j = list[next++];
        const s = Date.now();
        console.error(`開始: ${j.set} シード${j.seed} ${j.ticks}Tick ${j.cond}${j.grid !== undefined ? ` grid=${j.grid}` : ''}`);
        results.push({ ...(await runJob(j)), sec: (Date.now() - s) / 1000 });
      }
    })
  );
}
await runAll(jobs);
// 空間索引：全シードで状態が一致した時だけ、0人から索引を使う条件の時間を監査なしで測る
const checks = results.filter((r) => r.set === 'gridcheck' && r.result);
const gridAllSame = checks.length > 0 && checks.length === seeds.length && checks.every((r) => r.result.allSame);
if (modes.has('grid') && gridAllSame) await runAll(seeds.map((sd) => ({ seed: sd, ticks: mainTicks, cond: 'all', set: 'grid', grid: 0 })));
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
// ビルド（画面の束ね。Electron の exe は作らない）
let build = '未実行';
try {
  const out = execSync('npx vite build', { stdio: 'pipe', encoding: 'utf8' });
  const sizes = out.split('\n').filter((x) => /dist\//.test(x)).map((x) => x.trim().replace(/\s+/g, ' '));
  build = `成功（npx vite build${sizes.length ? `：${sizes.join('、')}` : ''}）`;
} catch (e) {
  build = `失敗\n\n\`\`\`\n${String(e.stdout ?? '').slice(-2000)}${String(e.stderr ?? e).slice(-2000)}\n\`\`\``;
}

L.push(`# ${TAG === 'emergence-fix' ? '創発測定・制度予期・空間索引の修正' : TAG} 測定（${short}）`, '');
L.push(`- 指示書: ${SPEC}（前々指示 docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md、前指示 docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md。表の定義の整理は docs/human-emergence-causal-repair-spec-2026-12-14.md 事前整理）`);
L.push(`- 実行した条件: ${[...modes].join('、')}`);
L.push(`- 基準コード: ${BASE}`);
L.push(`- 対象コミット: ${git('rev-parse HEAD')}（作業ツリーの src・scripts の変更 ${git('status --porcelain -- src scripts') ? 'あり' : 'なし'}）`);
const DIFF_FROM = opt('diff-from', BASE);
L.push(`- 変更ファイル（${DIFF_FROM === BASE ? '基準から' : `${DIFF_FROM.slice(0, 7)} から`}）: ${git(`diff --name-only ${DIFF_FROM} HEAD -- src scripts`).split('\n').filter(Boolean).join('、')}`);
L.push(`- 型チェック: ${tsc}`);
L.push(`- ビルド: ${build}`);
L.push(`- 実行環境: Node ${process.version}、CPU ${cpus().length}（${cpus()[0]?.model ?? '?'}）、メモリ ${(totalmem() / 2 ** 30).toFixed(1)}GB、並列度 ${PARALLEL}`);
L.push(`- 所要時間（全体）: ${totalSec.toFixed(0)}秒`, '');

const failed = results.filter((r) => r.error);
for (const r of failed) L.push(`- 失敗: シード${r.seed} ${r.cond}`, '', '```', r.error, '```', '');
const ok = results.filter((r) => r.result && r.set !== 'gridcheck' && r.set !== 'base').sort((a, b) => a.set.localeCompare(b.set) || a.seed - b.seed || a.cond.localeCompare(b.cond));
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
      const users = t.users;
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
  head('シード', '条件', '作った', '強めた', '押し出し', '利用', '目撃', '正当性 上', '正当性 下', '制裁予期 上', '担い手不在', '届かない担い手', '予期で選んだ', '予期なしで選んだ', '免許 予期で守った/守らなかった', '予期の持ち主が気づいた長の交代', '予期の持ち主が捨てた消えた組織への予期');
  for (const r of rs) {
    const e = r.result.expectation;
    const kv = (o) => Object.entries(o).map(([a, b]) => `${a} ${b}`).join('、') || '0';
    row(r.result.seed, r.result.cond, e.formed, e.strengthened, e.evicted, kv(e.used), kv(e.watched), kv(e.legitUp), kv(e.legitDown), kv(e.sanctionUp), kv(e.holderGone), e.outOfReach, kv(e.pickedByExpectation), kv(e.pickedByW), `${e.licenseFlippedComply}/${e.licenseFlippedDefy}`, e.leaderChanged, e.orgGone);
  }
  L.push('', '- 右の二列は組織の実数ではない。長の交代は「免許の判断で、予期を持つ人が前と違う長に気づいた回数」、組織の消滅は「予期を持つ人が触れた時に、担い手の組織が消えていて予期を捨てた回数」。組織と長の実数は下の「組織の持続」の表（組織の見直しごとに読んだ値）にある。', '');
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

  sectionFix(rs);
  sectionStage1(rs);
  sectionStage1Fix(rs);
  sectionAttention(rs, { L, f, row, head, baseDir: modes.has('base') ? baseDirOf(BASE) : null });
  sectionBaseBuild(rs, { L, f, row, head });
  sectionFamily(rs, { L, f, row, head });
  sectionThreat(rs, { L, f, row, head });
  sectionThreatSide(rs, { L, f, row, head });
  sectionSocialRemainder(rs, { L, f, row, head });
  sectionCopresence(rs, { L, f, row, head });
  sectionPerceptionClosure(rs, { L, f, row, head });
  sectionStage1Economy(rs, { L, f, row, head });
  sectionLandShare(rs, { L, f, row, head });
  sectionOwnDayDecay(rs, { L, f, row, head });
  sectionVenueOwnTime(rs, { L, f, row, head });
  sectionMerchantExchange(rs, { L, f, row, head });
  sectionWorkBench(rs, { L, f, row, head });
  sectionPatrol(rs, { L, f, row, head });
  sectionTertiaryReceiver(rs, { L, f, row, head });
  sectionSocialOrg(rs, { L, f, row, head });
  sectionThreatSpace(rs, { L, f, row, head });
  sectionInfoLearn(rs, { L, f, row, head });
  sectionIndividual(rs, { L, f, row, head });
  sectionJudgment(rs, { L, f, row, head });
  sectionKirimizu(rs, { L, f, row, head });
  sectionMateConsent(rs, { L, f, row, head });
  sectionWInference(rs, { L, f, row, head });
  sectionPlaceCapacity(rs, { L, f, row, head });
  sectionOwnGoods(rs, { L, f, row, head });
  sectionHandOff(rs, { L, f, row, head });
  sectionChildVoiceRaw(rs, { L, f, row, head });
  sectionChildVoiceResponder(rs, { L, f, row, head });
  sectionNativeOrigin(rs, { L, f, row, head });
  sectionMiningSkirmish(rs, { L, f, row, head });
  sectionUpbringing(rs, { L, f, row, head });
  sectionSelfRound(rs);
}

/** 自給と仕事の一巡り（docs/self-provisioning-work-round-fix-spec-2026-12-14.md）の値。測定器の件数と終了時の状態 */
function sectionSelfRound(rs) {
  const withR = rs.filter((r) => r.result.stage1?.selfRound);
  if (withR.length === 0) return;
  const kv = (o, d = 2) => Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([a, b]) => `${a} ${typeof b === 'number' ? f(b, d) : b}`).join('、') || '0';
  const pick = (o, pre) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => k.startsWith(pre)).map(([k, v]) => [k.slice(pre.length), v]));
  const g = (c, k) => c[k] ?? 0;
  L.push('## 自給と仕事の一巡り（docs/self-provisioning-work-round-fix-spec-2026-12-14.md。実行全体の測定器の値と終了時の状態）', '');

  L.push('### 人口・出生・死因・施設（終了時と実行全体）', '');
  head('シード', '人間/山/海', '人間の最多', '世界の終わり', '混血の誕生（累計）', '生まれた人間', '亡くなった人間', '人間の死因', '食べられなかった食事', '施設（種類別）', '住まい', '概念 試み/命名', '通訳', '協定 成立/破棄');
  for (const r of withR) {
    const d = r.result;
    const fx = d.stage1.fix;
    row(d.seed, `${d.pop.human}/${d.pop.highlander}/${d.pop.abyssal}`, d.maxHumanPop, d.endings, fx.hybridsBorn ?? 'n/a', fx.births.n, fx.deaths.n, kv(fx.humanDeathCauses, 0), d.stage1.selfRound.foodUnmet ?? 'n/a', kv(d.venuesByKind, 0), d.dwellings, `${d.conceptsTried}/${d.conceptsNamed}`, d.interpreters, `${d.pactsFormed}/${d.pactsBroken}`);
  }
  L.push('', '- 人間の死因：本人の記録の死因（お産・新生児）、毒（塩化・霧化）、塩の像（富）、傷（20 Tick 以内の傷・脅威）、寿命、飢え（亡くなった時の食料値15未満）、その他。測定スクリプトが亡くなった人の最後の状態から分けた値。', '');

  L.push('### 自給（職とは別の、本人と家族の食料を得る営み）', '');
  head('シード', '試行', '成功', '失敗', '結末', '採れた食料', '時間（Tick計）', '場所の出どころ', '見送り', '家族の分も採りに出た', '家族への扶養（手元を分けた）', '家族への扶養（親が買って食べさせた）', '交換で得て食べた', '食料職の自給分', '食料職の余り（売りに出せる分）', '終了時：出かけている人/食べ物の場所を覚えた人・件数/手元の食料が1日分未満の働ける人間/人間の食料値の平均');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const x = r.result.stage1.selfRound;
    const self = pick(c, 'self:');
    row(r.result.seed, g(self, '試行'), g(self, '成功'), g(self, '失敗'), kv(pick(c, 'self:結末:'), 0), f(g(self, '食料')), f(g(self, '時間'), 0), kv(pick(c, 'self:場所の出どころ:'), 0), kv(pick(c, 'self:見送り:'), 0), g(self, '家族の分も採りに出た'), f(g(self, '家族への扶養（手元を分けた）')), f(g(self, '家族への扶養（親が買って食べさせた）')), f(g(self, '交換で得て食べた')), f(g(self, '食料職の自給分')), f(g(self, '食料職の余り')), `${x.provisioningNow}/${x.foodSpots.holders}・${x.foodSpots.spots}/${x.humanFoodShort}/${f(x.humanSatietyMean, 1)}`);
  }
  L.push('');

  L.push('### 仕事の一巡り（職ごと。開始から結末まで）', '');
  L.push('- 結末：自己消費・売却・交換・渡した（家族・施し）は品の行き先のうち最も多かったもの。売れ残り＝作り終えてから3生活日（120 Tick）売れも使われもしない残りがあった、または結末待ちの器（6件）からあふれた。諦め＝何も得ずにやめた（鉱脈が見つからない・獲れない）。失った＝傷み・壊された・盗られた・持ち主の死。時間＝始めから結末までのTickの合計。在庫を抱えた期間＝作り終えから結末までのTickの合計。量の単位は品の単位（食料はユニット）。', '');
  head('シード', '職', '開始', '結末（件）', '時間計', '在庫を抱えた期間計', '収入（売れた代金）', '売却量', '交換量', '自己消費量', '渡した量', '売れ残り量', '失った量（うち持ち主の死）', '終了時 開いている巡り/結末待ちの残り');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const x = r.result.stage1.selfRound;
    const jobs = new Set();
    for (const k of Object.keys(c)) {
      const m = /^round:(?:開始|結末|時間|在庫を抱えた期間|収入|売却量|交換量|自己消費量|渡した量|売れ残り量|失った量|持ち主の死で閉じた量):([a-z_]+)/.exec(k);
      if (m) jobs.add(m[1]);
    }
    for (const j of Object.keys(x.openRoundsByJob)) jobs.add(j);
    for (const j of [...jobs].sort()) {
      const left = Object.entries(x.lotsEnd).filter(([k]) => k.startsWith(`${j}:`)).map(([k, v]) => `${k.split(':')[1]} ${f(v.left)}`).join('、') || '0';
      row(r.result.seed, j, g(c, `round:開始:${j}`), kv(pick(c, `round:結末:${j}:`), 0), f(g(c, `round:時間:${j}`), 0), f(g(c, `round:在庫を抱えた期間:${j}`), 0), f(g(c, `round:収入:${j}`)), f(g(c, `round:売却量:${j}`)), f(g(c, `round:交換量:${j}`)), f(g(c, `round:自己消費量:${j}`)), f(g(c, `round:渡した量:${j}`)), f(g(c, `round:売れ残り量:${j}`)), `${f(g(c, `round:失った量:${j}`))}（${f(g(c, `round:持ち主の死で閉じた量:${j}`))}）`, `${x.openRoundsByJob[j] ?? 0}/${left}`);
    }
  }
  L.push('');
  head('シード', '職の人数（全種族、終了時）', '人間の職（終了時）', '採掘を見送ったTick（売り先の見込みを超える在庫）', '原料の売り込み・交換（件）', '交換の量', '原料の売り先を覚えた人/件数');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const x = r.result.stage1.selfRound;
    const barter = pick(c, 'barter:');
    const counts = Object.fromEntries(Object.entries(barter).filter(([k]) => !k.endsWith('の量')));
    const qty = Object.fromEntries(Object.entries(barter).filter(([k]) => k.endsWith('の量')));
    row(r.result.seed, kv(r.result.jobs, 0), kv(r.result.stage1.fix.jobsEnd, 0), g(c, 'round:採掘を見送ったティック（売り先の見込みを超える在庫）'), kv(counts, 0), kv(qty), `${x.rawOutlets.holders}/${x.rawOutlets.outlets}`);
  }
  L.push('');

  L.push('### 潮珀の行き先', '');
  head('シード', '採掘', '売却（塩貨）', '売却の塩貨', '交換（物々）', '鋳造で使った', '鋳た塩貨', '採掘の一巡り 売れ残り量', '相続', '住まいに残った', '残った物から見つかった', '終了時 住まいに残っている', '劣化', '終了時 手元（全員/人間）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const x = r.result.stage1.selfRound;
    const rf = r.result.stage1.fix.rawFlows.rawShiohaku;
    row(r.result.seed, f(rf.produced), f(g(c, 'flow:rawShiohaku:sold') - g(c, 'barter:rawShiohakuの量')), f(rf.tradedCoin), f(g(c, 'barter:rawShiohakuの量')), f(rf.consumed), f(rf.mintedCoin), f(g(c, 'round:売れ残り量:miner')), f(g(c, 'estate:相続:rawShiohaku')), f(g(c, 'estate:住まいに残った:rawShiohaku')), f(g(c, 'estate:発見:rawShiohaku')), f(x.estatesEnd.rawShiohaku ?? 0), '0（潮珀は朽ちない）', `${f(x.amberHeldByAll)}/${f(x.amberHeldByHumans)}`);
  }
  L.push('');

  L.push('### 亡くなった人の物（相続・住まいへの残留・発見・劣化）', '');
  head('シード', '相続（件、受け手別）', '相続した量', '住まいに残った（件）', '住まいに残った量', '見つかった（件）', '見つかった量', '見つかるまでのTick（平均）', '劣化', '終了時に場所に残っている', '持ち主なく失われた（第2段階対象。件）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const x = r.result.stage1.selfRound;
    const inh = pick(c, 'estate:相続:');
    const inhN = Object.fromEntries(Object.entries(inh).filter(([k]) => k.startsWith('件:')).map(([k, v]) => [k.slice(2), v]));
    const inhQ = Object.fromEntries(Object.entries(inh).filter(([k]) => !k.startsWith('件')));
    const left = pick(c, 'estate:住まいに残った:');
    const found = pick(c, 'estate:発見:');
    const { 件: leftN, ...leftQ } = left;
    const { 件: foundN, ...foundQ } = found;
    const { count, ...endQ } = x.estatesEnd;
    row(r.result.seed, kv(inhN, 0), kv(inhQ), leftN ?? 0, kv(leftQ), foundN ?? 0, kv(foundQ), foundN ? f(g(c, 'estate:発見までのティック') / foundN, 1) : 'n/a', kv(pick(c, 'estate:劣化:')), `${count}件：${kv(endQ)}`, kv(pick(c, 'stock:持ち主なく失われた:'), 0));
  }
  L.push('');

  L.push('### 遺物（住まいに残った物）の発見の在場（estateAt:。実行全体。Inheritance の processEstates。遺物の場所から AT_VENUE_M=60m 以内にいる時だけ持ち帰れる。deedSee（150m）は見えていることの測定として残す）', '');
  head('シード', '見回しに届いた遺物の延べ', 'deedSee 以内に社会の一員がいた延べ', 'deedSee 以内に誰もいなかった延べ', 'deedSee 以内にいたが60m以内に誰もいなかった延べ（見えただけ）', '60m以内に在場する人がいた延べ', '持ち帰れた件数', '持ち帰れた塩貨', '持ち帰れた蓄え', '見えただけで塩貨・蓄え・遺物が動いた件数', '劣化で減った量（estate:劣化:）', '中身が尽きて消えた件数', '終了時に残った遺物（件：量）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'estateAt:';
    const { count: cnt, ...endQ2 } = r.result.stage1.selfRound.estatesEnd;
    row(r.result.seed, g(c, `${k}見回しに届いた遺物の延べ`), g(c, `${k}deedSee 以内に社会の一員がいた延べ`), g(c, `${k}deedSee 以内に誰もいなかった延べ`), g(c, `${k}deedSee 以内にいたが AT_VENUE_M 以内に誰もいなかった延べ（見えただけ）`), g(c, `${k}AT_VENUE_M 以内に在場する人がいた延べ`), g(c, `${k}持ち帰れた件数`), kv(g(c, `${k}持ち帰れた塩貨`) ? { 塩貨: g(c, `${k}持ち帰れた塩貨`) } : {}), g(c, `${k}持ち帰れた蓄え`), g(c, `${k}見えただけで塩貨・蓄え・遺物が動いた件数`), kv(pick(c, 'estate:劣化:')), g(c, `${k}中身が尽きて消えた件数`), `${cnt}件：${kv(endQ2)}`);
  }
  L.push('');
  L.push('- 遺物の発見（processEstates が ESTATE_SCAN_TICKS=5 Tick ごとに行う）は、isSocialBeing と energy > 0 の条件・在場する人が複数いる時の選び方（最も近い人、同距離なら id の小さい人）・ESTATE_SCAN_TICKS・劣化（食料・materials・mistMoss・herbs・reeds とその率）・中身の尽きた遺物を消す既存の扱い・移す塩貨と蓄えの量・発見の既存測定（estate:発見:）を従来のままにして、遺物を持ち帰れるのは、本人が遺物の場所（e.x/e.y）から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ。deedSee（150m）以内に見えただけでは、塩貨・蓄え・遺物の存続・発見の測定のどれも動かさず、遺物はその場所に残り続け、劣化し続ける。新しい半径・閾値・優先順位・同意や交渉・移動や旅・接近・配達・記憶・持ち帰りの上限・所要時間は置いていない。', '');
  L.push('- 延べは、見回しのたびに1遺物ごとに数える（遺物の数×見回しの回数）。「見えただけ」は、deedSee 以内に社会の一員がいたが、60m以内には誰もいなかった見回し。「見えただけで…動いた件数」は、その見回しで遺物の塩貨・蓄えの合計や発見が動いた件数（構造上0。経路を通らなければ未検証）。誰も60m以内に来なければ、遺物は残り続け、劣化の欄と終了時に残った遺物の欄に生の数字で出る。測定のための値は判断には戻していない。延べが0ならその経路を通らなかったので未検証。件数を出すために距離や値は動かしていない。', '');
  L.push('- 未接続：取引台帳の継承（inheritLedger の相続人の一覧）、familyNeed・childHungry が距離を問わず数えられること、gestationRate が伴侶の蓄え・塩貨・childHungry を読むこと、子の出生位置、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、拠点が整った後の moveIn や既存拠点への移り、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 塩貨・蓄え・潮珀の相続の相続人の在場（inhAt:。実行全体。Inheritance の inheritOnDeath。heirsOf が選んだ段の中で、亡くなった人から AT_VENUE_M=60m 以内にいる人だけが受け取る。その段の全員が不在なら住まいの遺物）', '');
  head('シード', '死の延べ（inheritOnDeath に届いた）', '物のある死', '物が何もない死', '選ばれた相続人の延べ（物のある死）', '在場者の延べ', '不在者の延べ', '全員在場（件）', '一部在場（件）', '全員不在（件）', '在場者へ移った塩貨', '在場者へ移った蓄え', '不在者へ移った（件/塩貨/蓄え）', '全員不在で住まいの遺物になった（件/塩貨/蓄え）', 'もともと相続人がいなくて遺物になった（件/塩貨/蓄え）', '物はあったが量が小さく遺物にならなかった死', '終了時に残った遺物（件：量）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'inhAt:';
    const { count: cnt2, ...endQ3 } = r.result.stage1.selfRound.estatesEnd;
    row(r.result.seed, g(c, `${k}死の延べ（inheritOnDeath に届いた）`), g(c, `${k}物のある死の延べ`), g(c, `${k}物が何もない死の延べ`), g(c, `${k}選ばれた相続人の延べ`), g(c, `${k}在場者の延べ`), g(c, `${k}不在者の延べ`), g(c, `${k}全員在場の件数`), g(c, `${k}一部在場の件数`), g(c, `${k}全員不在の件数`), f(g(c, `${k}在場者へ移った塩貨`)), f(g(c, `${k}在場者へ移った蓄え`)), `${g(c, `${k}不在者へ移った件数`)}/${f(g(c, `${k}不在者へ移った塩貨`))}/${f(g(c, `${k}不在者へ移った蓄え`))}`, `${g(c, `${k}全員不在で住まいの遺物になった:件数`)}/${f(g(c, `${k}全員不在で住まいの遺物になった:塩貨`))}/${f(g(c, `${k}全員不在で住まいの遺物になった:蓄え`))}`, `${g(c, `${k}もともと相続人がいなくて遺物になった:件数`)}/${f(g(c, `${k}もともと相続人がいなくて遺物になった:塩貨`))}/${f(g(c, `${k}もともと相続人がいなくて遺物になった:蓄え`))}`, g(c, `${k}物はあったが量が小さく遺物にならなかった死の延べ`), `${cnt2}件：${kv(endQ3)}`);
  }
  L.push('');
  L.push('段別（子・伴侶・同居者・相続人なし）：', '');
  head('シード', '段', '物のある死', '物が何もない死', '選ばれた相続人の延べ', '在場者の延べ', '不在者の延べ', '全員在場（件）', '一部在場（件）', '全員不在（件）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'inhAt:段別:';
    for (const t of ['子', '伴侶', '同居者', '相続人なし']) {
      row(r.result.seed, t, g(c, `${k}物のある死:${t}`), g(c, `${k}物が何もない死:${t}`), g(c, `${k}${t}:選ばれた相続人の延べ`), g(c, `${k}${t}:在場者の延べ`), g(c, `${k}${t}:不在者の延べ`), g(c, `${k}${t}:全員在場の件数`), g(c, `${k}${t}:一部在場の件数`), g(c, `${k}${t}:全員不在の件数`));
    }
  }
  L.push('');
  L.push('蓄えの内訳（潮珀は rawShiohaku）：', '');
  head('シード', '在場者へ移った蓄え', '全員不在で住まいの遺物になった蓄え', 'もともと相続人がいなくて遺物になった蓄え');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'inhAt:';
    row(r.result.seed, kv(pick(c, `${k}在場者へ移った蓄え:`)), kv(pick(c, `${k}全員不在で住まいの遺物になった:蓄え:`)), kv(pick(c, `${k}もともと相続人がいなくて遺物になった:蓄え:`)));
  }
  L.push('');
  L.push('- 塩貨・蓄え・掘って運んでいた潮珀の相続は、heirsOf が選んだ既存の段（生きている子、いなければ伴侶、いなければ同居者。isSocialBeing と energy > 0、COHABIT_M=60m の同居者の定義は従来のまま）の中で、亡くなった人の実際の位置（a.x/a.y）から既存の AT_VENUE_M（60m。Venues.isAt）以内にいる人だけが受け手。在場者がいれば、従来の均等分けを在場者だけの人数で行い、不在者の取り分は取り置かない。その段の全員が不在なら、次の段へは進まず、相続人のいない時と同じく塩貨と蓄えの全量が亡くなった人の住まいの場所の遺物（Estate）になる。新しい半径・閾値・優先順位・同意や交渉・移動や旅・接近・配達・記憶・保管者・権利・取り置き・持ち帰りの上限・所要時間は置いていない。測定のための値は判断には戻していない。', '');
  L.push('- 件数・延べは、物のある死（塩貨か手元の蓄えが何かある死）と物が何もない死を分けて数える。選ばれた相続人・在場者・不在者の延べ、全員在場・一部在場・全員不在の件数は物のある死だけ（相続人のいない死は含まない）。「不在者へ移った」は、不在者の塩貨・蓄えが相続の前後で増えた件数（構造上0。経路を通らなければ未検証）。「相続」の既存欄（estate:相続:）は、在場者へ届いた死だけを数える（全員不在の死は estate:住まいに残った: に入る）。取引台帳の継承（inheritLedger）と亡くなった人の衣（passOnClothing）へ渡す相続人の一覧は今回広げず、従来の heirsOf の全員のまま（未接続。passOnClothing は前の修正で受け手の在場を見ている）。', '');
  L.push('### 需要の記憶', '');
  head('シード', '持つ人/件数（終了時）', '相手のある記憶（終了時）', '出どころ（終了時）', '器（8件）いっぱいの人', '押し出し', '重複更新', '重複を抑えた', '失効（理由別）', '相手も場所もない不足を積まなかった', '自分の不足（覚えた/更新。需要に数えない）', '自分の不足 持つ人/件数（終了時）', '記憶が職につながった', '記憶が仕事につながった', '記憶が売上につながった（うち記憶の相手に売れた）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const x = r.result.stage1.selfRound;
    const s1 = r.result.stage1;
    row(r.result.seed, `${s1.demandNotes.holders}/${s1.demandNotes.notes}`, x.demandWithPartner, kv(x.demandBySrc, 0), s1.fix.demandAtCap, g(c, 'demand:器からあふれて押し出し'), g(c, 'demand:重複更新'), g(c, 'demand:重複を抑えた'), kv(pick(c, 'demand:失効:'), 0), g(c, 'demand:相手も場所もない不足を積まなかった'), `${g(c, 'demand:自分の不足を覚えた（需要に数えない）')}/${g(c, 'demand:自分の不足を更新（需要に数えない）')}`, `${x.ownWants.holders}/${x.ownWants.wants}`, g(c, 'demand:記憶が職につながった'), g(c, 'demand:記憶が仕事につながった'), `${g(c, 'demand:記憶が売上につながった')}（${g(c, 'demand:記憶の相手と売上が一致')}）`);
  }
  L.push('');

  L.push('### 所有者・場所・時間の欠け', '');
  head('シード', '倉庫（持ち主のない置き場）に残った欄', '結末待ちの量が手元より多い人（終了時）', '持ち主なく失われた（件）', '時間を経路が渡さず、前の巡りからの間で読んだ一巡り（経路別）', '最初の巡りで既定の長さ（12 Tick）を使った一巡り（経路別）', '時間の付いていない一巡り');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const x = r.result.stage1.selfRound;
    row(r.result.seed, r.result.stage1.warehouseLeft, x.lotShortOfHeld, kv(pick(c, 'stock:持ち主なく失われた:'), 0), kv(pick(c, 'round:長さを前の巡りからの間で読んだ:'), 0), kv(pick(c, 'round:最初の巡りで既定の長さ:'), 0), kv(pick(c, 'round:時間なし（未接続）:'), 0));
  }
  L.push('', '- 今回から、経路が長さを渡さない一巡りは既定の長さや前の巡りとの差で埋めず「時間の付いていない一巡り（未接続）」として経路別に数える（長さ・被害の窓は記録しない）。', '');
  L.push('### 無接触効果（経路別。今回は直さず数えるだけ）', '');
  head('シード', '経路別の件数');
  for (const r of withR) row(r.result.seed, kv(pick(r.result.stage1.causal, 'nocontact:'), 0));
  L.push('', '- 治療・出産介助：見える範囲（deedSee）より離れたまま効果が届いた件数と、そばで届いた件数。治療者・介助者は患者・母・新生児から着いたとみなす距離（Venues.AT_VENUE_M 60m）の内にいる治せる人から選ばれる（Medicine.presentHealers）。三次産業：その MacroTick に仕事場で働いたティックが0のまま、酒場・語り・傭兵の効果を配った件数（効果はそばの人へ届く）。', '');
  L.push('### 三次産業（tert:。実行全体。職ごと）', '');
  head('シード', '職', '働いたティックあり（延べ）', '効果を配った', '受け手（延べ）', '客・聞き手・対象なし', 'workedTicks 0 で見送った', '働かずに配った', '保存食の消費');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    for (const j of ['innkeeper', 'storyteller', 'mercenary']) row(r.result.seed, j, g(c, `tert:働いたティックあり:${j}`), g(c, `tert:効果を配った:${j}`), g(c, `tert:受け手:${j}`), g(c, `tert:相手なし:${j}`), g(c, `tert:workedTicks0で見送った:${j}`), g(c, `nocontact:三次産業の効果を働かずに配った:${j}`), f(c[`tert:保存食の消費:${j}`] ?? 0, 2));
  }
  L.push('', '- その MacroTick に仕事場で働いたティック（workedTicks、MacroTick の終わりに数え直す）が0の酒場・語り・傭兵は、効果も保存食の消費も置かず見送る。受け手は見える範囲（deedSee）の人のまま。', '');
  L.push('### 患者・治療者を探す経路（sight:。実行全体。経路ごと）', '');
  head('シード', '経路', '探した延べ', '探した延べ（種族別）', '見える範囲の相手を選んだ', '距離の帯', '見える範囲に相手がいなかった', '（測定のみ）見える範囲の外に候補がいた（選ばず）', '見える範囲の外の相手を選んだ');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    for (const route of ['治療者が患者を探す', '塩化した人がsalt_scraperを探す', '鈴守りが迷子を探す']) {
      const k = `sight:${route}:`;
      row(r.result.seed, route, g(c, `${k}探した延べ`), kv(pick(c, `${k}探した延べ（種族）:`), 0), g(c, `${k}見える範囲の相手を選んだ`), kv(pick(c, `${k}見える範囲の相手を選んだ（距離）:`), 0), g(c, `${k}見える範囲に相手がいなかった`), g(c, `${k}（測定のみ）見える範囲の外に候補がいた（選ばず）`), g(c, `${k}見える範囲の外の相手を選んだ`));
    }
  }
  L.push('', '- 探す相手は見える範囲（deedSee）にいる人だけ。見える範囲の外の候補の数は測定のみで、行き先・意図・仕事の判断へ戻さない。探した延べが0の経路は、人間が0人などでその経路を通らなかったため未検証。', '');
  L.push('### 鈴守り（bell）の迷子の経路（sight:鈴守りが迷子を探す。実行全体）', '');
  head('シード', '霧の線で探した延べ（種族別）', '見える範囲の相手を選んだ', '距離の帯', '見える範囲に相手がいなかった', '（測定のみ）見える範囲の外に候補がいた（選ばず）', '　うち2km以内', '　うち2kmの外', '見える範囲の外の相手を選んだ', '見張りに進んだ延べ');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'sight:鈴守りが迷子を探す:';
    row(r.result.seed, kv(pick(c, `${k}探した延べ（種族）:`), 0), g(c, `${k}見える範囲の相手を選んだ`), kv(pick(c, `${k}見える範囲の相手を選んだ（距離）:`), 0), g(c, `${k}見える範囲に相手がいなかった`), g(c, `${k}（測定のみ）見える範囲の外に候補がいた（選ばず）`), g(c, `${k}（測定のみ）見える範囲の外に候補がいた:2km以内`), g(c, `${k}（測定のみ）見える範囲の外に候補がいた:2kmの外`), g(c, `${k}見える範囲の外の相手を選んだ`), g(c, `${k}見張りに進んだ`));
  }
  L.push('');
  head('シード', '救助効果が起きた', '遭遇時の距離m（計）', 'yの移動量（絶対値の計）', 'isMute解除とWの置き直し');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'sight:鈴守りが迷子を探す:';
    row(r.result.seed, g(c, `${k}救助効果が起きた`), f(g(c, `${k}救助効果:遭遇時の距離m（計）`), 1), f(g(c, `${k}救助効果:yの移動量（絶対値の計）`), 3), g(c, `${k}救助効果:isMute解除とWの置き直し`));
  }
  L.push('', '- 鈴守りは霧の線（mistLevel > 0.25）の間だけ迷子（人間で y < 0.26 または isMute）を探す。従来は世界の全員から距離を問わず最初の1人を知っていたので、見える範囲の外の候補は2kmで切らず「2km以内／2kmの外」に分ける（測定のみ。判断へ戻さない）。救助の効果（距離 0.05 未満で y を 0.36、isMute 解除と W の置き直し）は値を変えていない。見える範囲（deedSee 150m）は 0.05（約305m）より小さいので、見えた時点で効果が起きる。探した延べが0なら人間が0人などでこの経路を通らなかったので未検証。', '');
  L.push('### 霧水（shrine:。実行全体。経路ごと）', '');
  L.push('#### drink_mist_water（学習の対策。LearningCountermeasures）', '');
  head('シード', '試みた延べ（種族別）', '近くの売り手から買えた', '買えなかった', '神殿に着いて湧き霧水を使った（種族別）', '神殿に着いておらず使わなかった（理由別）', '神殿に着いておらず使わなかった（種族別）', '着いた', '着いたが塩貨が足りなかった', '着いたが在庫がなかった', '場所なしに支払い・在庫減少・濁り低下が起きた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'shrine:霧水:';
    row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), g(c, `${k}近くの売り手から買えた`), g(c, `${k}買えなかった`), kv(pick(c, `${k}神殿に着いて湧き霧水を使った（種族）:`), 0), kv(pick(c, `${k}神殿に着いておらず使わなかった:`), 0), kv(pick(c, `${k}神殿に着いておらず使わなかった（種族）:`), 0), g(c, `${k}神殿に着いた`), g(c, `${k}着いたが塩貨が足りなかった`), g(c, `${k}着いたが在庫がなかった`), kv(pick(c, `${k}場所なしに起きた:`), 0));
  }
  L.push('', '- 売り手から買えなかった後の湧き霧水は、本人が実在する神殿（Venues.venueAt で本人の位置の近くの shrine を特定し、Venues.isAt の60m 内）に着いている時だけ。着いていなければ支払い・在庫減少・濁り低下・取引の記録を起こさず、対策は成立しなかった（false）。着いた時にだけ塩貨（8）と在庫（>=1）を確かめる。「神殿に着いておらず使わなかった」の理由：神殿が世界にない／神殿が近くにない／神殿の近くだが着いていない。「場所なし…」は支払い・在庫・濁りの前後を比べた値（構造上0。経路を通らなければ未検証）。試みた延べが0なら経路を通らなかったので未検証。', '');
  L.push('#### 神殿へ向かう判断（HumanBehavior。人間）', '');
  head('シード', '神殿へ向かった延べ', '着いて使った', '着いたが在庫がなかった', '到着前に効果が起きた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    row(r.result.seed, g(c, 'shrine:向かった:延べ'), g(c, 'shrine:着いて使った'), g(c, 'shrine:着いたが在庫がなかった'), g(c, 'shrine:到着前に効果が起きた'));
  }
  L.push('', '- 向かう条件は本人の濁り（85以上）・塩貨（8以上）・通える神殿（住まいから1.5km 内）だけ。霧水の在庫（2026-12-20 から場所ごと：state.kirimizuPlaces）は出発・継続の判断に使わず、着いた時に、着いた神殿の立つ場所の在庫だけを確かめる。向かった延べはティックごとの数（着いてからも待つ間は数える）。向かった延べが0ならこの経路を通らなかったので未検証。', '');
  L.push('- 2026-12-20：世界で一つの在庫（state.kirimizuStock）は場所ごとの在庫（state.kirimizuPlaces。粗い場の区画ごと）へ置き換えた。場所ごとの凝結・蒸発・山の民の恵み・消費は節「霧水の場所ごとの在庫」。所有者・保管者は持たない（場所に溜まる）。価格（8）・効果量は変えていない。', '');
  L.push('### 薬草を集める（forage:薬草:。実行全体。stock_herbs の経路）', '');
  head('シード', '試みた延べ（種族別）', '試みた延べ（本人の帯域別）', '手の届く帯域に薬草の帯が含まれていた', '手の届く帯域に薬草の帯が含まれていなかった', '集められた件数（種族別）', '集められた件数（本人の帯域別）', '集められた量（計）', '手の届く範囲になく集めなかった', '手の届く範囲だったが量0だった', '範囲外で蓄え・生態系減少・体力消費が起きた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'forage:薬草:';
    row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), g(c, `${k}手の届く帯域に薬草の帯が含まれていた`), g(c, `${k}手の届く帯域に薬草の帯が含まれていなかった`), kv(pick(c, `${k}集められた件数（種族）:`), 0), kv(pick(c, `${k}集められた件数（本人の帯域）:`), 0), f(g(c, `${k}集められた量（計）`), 3), g(c, `${k}手の届く範囲になく集めなかった`), g(c, `${k}手の届く範囲だったが量0だった`), g(c, `${k}範囲外で起きた:蓄え・生態系減少・体力消費`));
  }
  L.push('', '- stock_herbs（学習の対策。LearningCountermeasures）は、本人の今いる位置から手の届く帯域（Harvesting.reachableBands。goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値は置いていない）の薬草だけを harvestProduct へ渡して集める。薬草の種は shadowless_fern（無影シダ、帯2）だけ。手の届く帯域に薬草がなければ蓄え・パーツ・生態系の減少・体力消費のどれも起こさず、対策は成立しなかった（false）。「手の届く範囲になく集めなかった」と「手の届く範囲だったが量0だった」は集められなかった時の内訳（後者は枯渇など）。「範囲外で…起きた」は、手の届く帯域に薬草がないのに蓄え・生態系の減少・体力消費のどれかが起きた件数（構造上0。経路を通らなければ未検証）。試みた延べが0なら経路を通らなかったので未検証。FORAGE_EFFORT（0.6）・FORAGE_ENERGY（6）は変えていない。', '');
  L.push('- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（パッチ番号はあるが本人のxとは結びつかない）。同じ帯域に入っていれば、帯域の中のどこにいても集められる。新しい場所の仕組みは作っていない。(2) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、SpatialCountermeasures など）は今回広げていない。', '');
  L.push('### 衣の材を採る（cloth:<経路>:。実行全体。processClothingCare の繕い／makeClothing の自分の衣・子の衣）', '');
  for (const [route, label] of [['mend', '繕い（processClothingCare）'], ['self', '自分の衣（makeClothing。本人が着る）'], ['child', '子の衣（makeClothing。親が採って子に作る）']]) {
    L.push(`#### ${label}`, '');
    head('シード', '試みた延べ（種族別）', '試みた延べ（本人の帯域別）', '手の届く帯域に材の帯が含まれていた', '手の届く帯域に材の帯が含まれていなかった', '採れた件数（種族別）', '採れた件数（本人の帯域別）', '採れた量（計）', '衣が動いた件数', '手の届く範囲になく採らなかった', '手の届く範囲だったが最低量に足りなかった', '範囲外で生態系減少・衣の変化・技能・体力消費が起きた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `cloth:${route}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), g(c, `${k}手の届く帯域に材の帯が含まれていた`), g(c, `${k}手の届く帯域に材の帯が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), g(c, `${k}衣が動いた件数`), g(c, `${k}手の届く範囲になく採らなかった`), g(c, `${k}手の届く範囲だったが最低量に足りなかった`), g(c, `${k}範囲外で起きた:生態系減少・衣の変化・技能・体力消費`));
    }
    L.push('');
  }
  L.push('- 衣の繕い（processClothingCare）と衣作り（makeClothing）は、採る本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。goHarvest・SelfProvision・stock_herbs と同じ既存の判定。新しい半径・閾値は置いていない）の材だけを harvestProduct へ渡して採る。材は人間 reeds（帯4）・海の民 coral（帯5）・山の民 mistMoss（帯1・2）。手の届く帯域にその種族の材の帯がなければ、生態系の減少・衣の変化・sew技能・体力消費のどれも起こさず、その試みは成立しなかった。MEND_EFFORT・MEND_MIN・CLOTHING_EFFORT・CLOTHING_MIN・体力消費（繕い2・作る4）・衣の回復量は変えていない。', '');
  L.push('- 試みた延べは、材を採る手前（繕う・作ると決めた時点）に届いた試みの数。「範囲外」は手の届く帯域に材の帯がなかった件数。「範囲外で…起きた」は、範囲外の試みのあと生態系・衣・sew技能・体力のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0なら、その経路を通らなかったので未検証。state.necessities.cloth の既存の欄のうち tries は、範囲外の試みも含めた「繕う・作ると決めた数」のまま（範囲外では noMaterial・materialShort を増やさない。このレポートには出していない）。', '');
  L.push('- 未接続：(1) 子に作る場合、子が本人のそばにいるかは今回接続した（直後の clothAt。cloth:child: の延べは子が在場していた試みだけになった。繕い・自分の衣は従来どおり）。(2) 住まい（buildDwellingAt の harvestProduct）はこの欄では扱わず、直後の「住まいの材を採る」で別に測る。(3) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(4) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、Fatigue・CaveOmens など）は今回広げていない。', '');
  L.push('### 子の衣を作る時の子の在場（clothAt:child:。実行全体。Exposure の makeClothing の子の衣。子が親から AT_VENUE_M=60m 以内にいる時だけ材の採取と衣作りへ進む）', '');
  head('シード', '体力条件を満たして子が在場していた延べ（種族別）', '体力条件を満たして子が在場していなかった延べ（種族別）', '在場していないのに生態系・子の衣・親の体力・技能・回数が動いた', '不在の子を見送って残りの子へ進んだ延べ（種族別）', '見送りの後、在場する子へ作れた延べ（種族別）', '見送りの後、在場する子が不在でない失敗で従来どおり止まった延べ（種族別）', '見送りなしに、不在でない失敗で従来どおり止まった延べ（種族別）', 'state.necessities.cloth の tries child（作ると決めた数。在場を問わず従来の意味）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'clothAt:child:';
    row(r.result.seed, kv(pick(c, `${k}体力条件を満たして子が在場していた延べ（種族）:`), 0), kv(pick(c, `${k}体力条件を満たして子が在場していなかった延べ（種族）:`), 0), g(c, `${k}在場していないのに動いた:生態系・子の衣・親の体力・技能・回数`), kv(pick(c, `${k}不在の子を見送って残りの子へ進んだ延べ（種族）:`), 0), kv(pick(c, `${k}不在の子の見送りの後、在場する子へ作れた延べ（種族）:`), 0), kv(pick(c, `${k}不在の子の見送りの後、在場する子が不在でない失敗で従来どおり止まった延べ（種族）:`), 0), kv(pick(c, `${k}不在の子の見送りなしに、不在でない失敗で従来どおり止まった延べ（種族）:`), 0), 'n/a（下の cloth:child: の試みた延べは在場していた分だけ）');
  }
  L.push('');
  L.push('- 子の衣（makeClothing の wearer が本人でない場合。processClothingCare から）は、呼び出し条件・子の選び方（衣のない／身をさらす子・親の体力30以上）・体力20未満で作れない扱い・reachableBands・CLOTHING_EFFORT・CLOTHING_MIN・体力消費4・最低量に足りない時の扱い（体力4を使い noMaterial と materialShort を増やして false）・衣の回復量を従来のままにして、子が親 a から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ、既存の材の採取と衣作りへ進む。子が在場していなければ、生態系・子の衣と clothingSpecies・親の体力・sew技能・made・clothingMade・materialShort・noMaterial のどれも動かさず、作れなかった（false）。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない。自分の衣は従来どおり。', '');
  L.push('- 延べは、makeClothing が体力20以上で子の在場の判定に届いた1回ごとの数（体力20未満で先に false になる分は含まない）。「在場していないのに動いた」は、在場していなかった試みのあとに材の生態系・親の体力・sew技能・子の衣と clothingSpecies・made・clothingMade・materialShort・noMaterial のどれかが動いた件数（構造上0。経路を通らなければ未検証）。上の cloth:child: の試みた延べ以下は、在場の判定が材を採る手前に入ったため、子が在場していた試みだけを数える（前回までの延べは在場の判定なしの数で意味が違う）。state.necessities.cloth の tries は従来どおり「作ると決めた数」で、在場していない試みも数える（tired も従来どおり）。呼び出し側（processClothingCare）は、子の衣が false で、理由が「子が親から AT_VENUE_M の外にいる（不在）」だけの時（失敗のあと親の体力が20以上で、子が不在）は、その子には何も動かさずに残りの子を既存の順と条件のまま続けて見る（見送り）。不在でない失敗（体力20未満・材の帯が手の届く帯域外・最低量に足りない等）は従来どおり break のまま。見送りの延べ・見送りの後に在場する子へ作れた延べ・見送りの後／見送りなしで不在でない失敗で止まった延べは測定のためだけで、判断には戻さない（経路を通らなければ未検証）。', '');
  L.push('- 未接続：拠点が整った後の moveIn や既存拠点への移り、実体への在場、家族の蓄えへの在場、亡くなった人の衣の受け渡し（passOnClothing）、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 住まいの材を採る（dwell:<経路>:。実行全体。buildDwellingAt）', '');
  for (const [route, label] of [['normal', '通常の住まい（buildDwelling。学習の対策から。建てる場所は本人の故郷 homeX/homeY）'], ['family', 'Family の拠点づくり（ensureBase。建てる場所は二人のあいだ）']]) {
    L.push(`#### ${label}`, '');
    head('シード', '試みた延べ（種族別）', '試みた延べ（本人の帯域別）', '手の届く帯域に材の帯が含まれていた（種族別）', '手の届く帯域に材の帯が含まれていなかった（種族別）', '手の届く帯域に材の帯が含まれていた', '手の届く帯域に材の帯が含まれていなかった', '採れた件数（種族別）', '採れた件数（本人の帯域別）', '採れた量（計）', '住まいが建った件数（種族別）', '住まいが建った件数（本人の帯域別）', '手の届く範囲になく採らなかった', '手の届く範囲だったが最低量に足りなかった', '範囲外で生態系減少・住まいの変化・体力消費が起きた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `dwell:${route}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), kv(pick(c, `${k}手の届く帯域に材の帯が含まれていた（種族）:`), 0), kv(pick(c, `${k}手の届く帯域に材の帯が含まれていなかった（種族）:`), 0), g(c, `${k}手の届く帯域に材の帯が含まれていた`), g(c, `${k}手の届く帯域に材の帯が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}住まいが建った件数（種族）:`), 0), kv(pick(c, `${k}住まいが建った件数（本人の帯域）:`), 0), g(c, `${k}手の届く範囲になく採らなかった`), g(c, `${k}手の届く範囲だったが最低量に足りなかった`), g(c, `${k}範囲外で起きた:生態系減少・住まいの変化・体力消費`));
    }
    L.push('');
  }
  L.push('- 住まいの材（buildDwellingAt）は、建てる本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。衣・薬草・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。材は人間 materials（帯4）・海の民 coral（帯5）・山の民 mistMoss（帯1・2）。手の届く帯域にその種族の住まいの材の帯がなければ、生態系の減少・住まいの変化・体力消費（12）・materialShort のどれも起こさず、建てられなかった（null）。手の届く範囲だったが量が DWELLING_MIN に足りない時の扱い（体力12を使い materialShort を増やして null）と、DWELLING_EFFORT（3）・DWELLING_MIN（2.5）・体力消費12は変えていない。', '');
  L.push('- 試みた延べは、材を採る手前（buildDwellingAt に届いた試みの数）。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・体力・住まい（差し替えや耐久）・dwellingsBuilt・materialShort のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。Family 側は、null が返ると baseBuildFailed と conceptionDeferred を数える既存の扱いのまま（範囲外の試みもこの失敗に数えられる。このレポートの「拠点」欄はその既存の欄）。', '');
  L.push('- 未接続：(1) 建てる場所（homeX/homeY や Family が決めた x/y）への在場は今回接続した（直後の dwellAt。dwell: の延べは在場していた本人の試みだけになった）。(2) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(3) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、Fatigue（修繕の材）・CaveOmens など）は今回広げていない。(4) 子に衣を作る場合の子の在場は今回接続した（clothAt）。', '');
  L.push('### 住まいを建てる場所への在場（dwellAt:<経路>:。実行全体。Exposure の buildDwellingAt。建てる場所（x,y）から AT_VENUE_M=60m 以内に本人がいる時だけ材の採取と建築へ進む）', '');
  head('シード', '経路', '在場していた延べ（種族別）', '在場していなかった延べ（種族別）', '在場していないのに生態系・住まい・体力・回数が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    for (const [route, label] of [['normal', '通常（buildDwelling。建てる場所は故郷 homeX/homeY）'], ['family', 'Family の拠点づくり（二人のあいだ）']]) {
      const k = `dwellAt:${route}:`;
      row(r.result.seed, label, kv(pick(c, `${k}在場していた延べ（種族）:`), 0), kv(pick(c, `${k}在場していなかった延べ（種族）:`), 0), g(c, `${k}在場していないのに動いた:生態系・住まい・体力・回数`));
    }
  }
  L.push('');
  L.push('- 住まい（buildDwellingAt）は、通常の呼び出し条件（体力35以上・既存の住まいの耐久0.6以下）・Family の呼び出し条件・場所の選び方・reachableBands・DWELLING_MATERIAL・DWELLING_EFFORT・DWELLING_MIN・体力12・最低量に足りない時の扱いを従来のままにして、建てる場所（x,y）から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内に本人がいる時だけ、既存の材の採取と建築へ進む。在場していなければ、生態系・住まい（差し替えや耐久）・体力・dwellingsBuilt・materialShort のどれも動かさず、建てられなかった（null）。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない。', '');
  L.push('- 延べは buildDwellingAt に届いた1回ごとの数。「在場していないのに動いた」は、在場していなかった試みのあとに材の種の生態系・体力・住まい・dwellingsBuilt・materialShort のどれかが動いた件数（構造上0。経路を通らなければ未検証）。上の「住まいの材を採る（dwell:）」の試みた延べ以下は、在場の判定が材を採る手前に入ったため、在場していた本人の試みだけを数える（前回までの延べは在場の判定なしの数で意味が違う）。Family 側は、null が返ると baseBuildFailed と conceptionDeferred を数える既存の扱いのまま（在場していなかった試みもこの失敗に数えられる。「拠点」欄はその既存の欄）。通常側は、null のあとの呼び出し側（学習の対策）の既存の扱いのまま。', '');
  L.push('- 未接続：拠点が整った後の moveIn や既存拠点への移り、子・実体への在場、家族の蓄えへの在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 道しるべの設置・手入れへの在場（waymarkAt:<新規|手入れ>:。実行全体。SpatialCountermeasures の setWaymark。対象（手入れは既存の道しるべ、新規は at）から AT_VENUE_M=60m 以内にいる時だけ材の採取と設置・手入れへ進む）', '');
  head('シード', '対象', '体力条件を満たして在場していた延べ（種族別）', '体力条件を満たして在場していなかった延べ（種族別）', '在場していないのに生態系・道しるべ・体力・回数が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    for (const th of ['新規', '手入れ']) {
      const k = `waymarkAt:${th}:`;
      row(r.result.seed, th, kv(pick(c, `${k}体力条件を満たして在場していた延べ（種族）:`), 0), kv(pick(c, `${k}体力条件を満たして在場していなかった延べ（種族）:`), 0), g(c, `${k}在場していないのに動いた:生態系・道しるべ・体力・回数`));
    }
  }
  L.push('');
  L.push('- 道しるべ（setWaymark）は、最後に迷った・見えなかった記憶の場所 at（なければ本人）を選び、at から既存 MARK_APART_M（150m）未満に既存の道しるべがあればそれを手入れ（wear を0）、なければ at に新規の道しるべ・landmark・waymarksSet を足す。この選び方と体力25以上は従来のまま。そのうえで、実際に手を入れる対象（手入れは既存の道しるべ、新規は at）から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内に本人がいる時だけ、既存の材の採取（reachableBands・MARK_EFFORT）と設置・手入れ（MARK_ENERGY）へ進む。在場していなければ、生態系・道しるべ／landmark・wear・waymarksSet・体力のどれも動かさず、成立しなかった（false）。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない。荷縛り bind_load は本人の荷なので対象外。', '');
  L.push('- 延べは、setWaymark が体力25以上で在場の判定に届いた1回ごとの数（体力不足で最初に false になる分は含まない）。「在場していないのに動いた」は、在場していなかった試みのあとに材の生態系・体力・既存の道しるべの wear・道しるべ／landmark の数・waymarksSet のどれかが動いた件数（構造上0。経路を通らなければ未検証）。以下の spatialMat の waymark_new／waymark_tend の延べは、在場していた本人の試みだけを数える（在場の判定が材を採る手前に入ったため。前回までの延べは在場の判定なしの数で意味が違う）。bind_load は従来どおり。', '');
  L.push('### 道しるべ・荷縛りの材を採る（spatialMat:<経路>:。実行全体。SpatialCountermeasures の setWaymark・bind_load）', '');
  for (const [route, label] of [['waymark_new', '道しるべを新しく立てる（set_waymark。近くに既存の道しるべがない場合。材は materials＝黒木マングローブ・帯4）'], ['waymark_tend', '道しるべを手入れする（set_waymark。近くに既存の道しるべがある場合。材は materials・帯4）'], ['bind_load', '荷を縛る（bind_load。材は reeds＝塩華アシ・帯4）']]) {
    L.push(`#### ${label}`, '');
    head('シード', '試みた延べ（種族別）', '試みた延べ（本人の帯域別）', '手の届く帯域に材の帯が含まれていた（種族別）', '手の届く帯域に材の帯が含まれていなかった（種族別）', '手の届く帯域に材の帯が含まれていた', '手の届く帯域に材の帯が含まれていなかった', '採れた件数（種族別）', '採れた件数（本人の帯域別）', '採れた量（計）', '成立した件数（種族別）', '成立した件数（本人の帯域別）', '手の届く範囲になく採らなかった', '手の届く範囲だったが量0だった', '範囲外で生態系減少・変化・体力消費が起きた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `spatialMat:${route}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), kv(pick(c, `${k}手の届く帯域に材の帯が含まれていた（種族）:`), 0), kv(pick(c, `${k}手の届く帯域に材の帯が含まれていなかった（種族）:`), 0), g(c, `${k}手の届く帯域に材の帯が含まれていた`), g(c, `${k}手の届く帯域に材の帯が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}成立した件数（種族）:`), 0), kv(pick(c, `${k}成立した件数（本人の帯域）:`), 0), g(c, `${k}手の届く範囲になく採らなかった`), g(c, `${k}手の届く範囲だったが量0だった`), g(c, `${k}範囲外で起きた:生態系減少・${route === 'bind_load' ? '荷縛り' : '道しるべ'}の変化・体力消費`));
    }
    L.push('');
  }
  L.push('- 道しるべ（setWaymark）と荷縛り（bind_load）の材は、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。道しるべは materials（黒木マングローブ・帯4だけ）、荷縛りは reeds（塩華アシ・帯4だけ）。手の届く帯域に帯4がなければ、生態系の減少・道しるべや荷縛りの変化・体力消費のどれも起こさず、成立しなかった（false）。手の届く範囲だったが量0の時は従来どおり false（体力は使わない）。MARK_EFFORT・MARK_ENERGY・MARK_APART_M・BIND_EFFORT・荷縛りの体力1は変えていない。', '');
  L.push('- 試みた延べは、材を採る手前に届いた数（道しるべは体力25未満で材を採る前に false になる分を含まない。従来から同じ順序）。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・体力・道しるべ（既存の摩耗・数・landmarks・waymarksSet）・荷縛り（bindUntil・loadsBound）のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。', '');
  L.push('- 未接続：(1) 道しるべを立てる場所（at）・手入れする道しるべへの在場は今回接続した（上の waymarkAt）。(2) 建てる場所（住まいの homeX/homeY・Family の x/y）への在場は今回接続した（上の dwellAt）。(3) 子に衣を作る場合の子の在場は今回接続した（clothAt）。(4) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(5) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、Fatigue（修繕の材）・CaveOmens など）は今回広げていない。', '');
  L.push('### 修繕の住まい・施設への在場（mendAt:<対象>:。実行全体。Fatigue の mendThing。住まいは DWELLING_REACH の内、施設は400m内のうち AT_VENUE_M=60m の内にいる時だけ候補）', '');
  head('シード', '対象', '気づいている兆しがあって在場していた候補の延べ（種族別）', '在場していなかったため候補にならなかった延べ（種族別）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    for (const th of ['住まい', '施設']) {
      const k = `mendAt:${th}:`;
      row(r.result.seed, th, kv(pick(c, `${k}気づいている兆しがあって在場していた候補の延べ（種族）:`), 0), kv(pick(c, `${k}在場していなかったため候補にならなかった延べ（種族）:`), 0));
    }
  }
  L.push('');
  L.push('- 在場していないのに生態系・対象・体力・回数が動いた件数（住まい・施設の候補のうち在場していなかったものの状態、または直す物が選ばれなかった時の生態系・体力・mended・mendNoMaterial が、呼び出しの前後で動いた件数。構造上0。経路を通らなければ未検証。キーごと）:');
  for (const r of withR) L.push(`  - シード${r.result.seed}: ${kv(pick(r.result.stage1.causal, 'mendAt:在場していないのに動いた:'), 0)}`);
  L.push('- 修繕（mendThing）の直す候補：道具は本人の持ち物として従来どおり。住まいは本人が Fatigue 既存の DWELLING_REACH（0.03。wearDwellings・Exposure と同じ「住まいの中とみなす距離」）の内にいる時だけ、施設は既存の400m（MEND_REACH_M）で探した上で、既存の Venues.AT_VENUE_M（60m。Venues.isAt）の内にいる時だけ候補にする。候補の中での優先（兆しの段、同じなら道具→住まい→施設）は従来のまま。在場していない住まい・施設は候補にならず、兆しの段の比べにも入らない。生態系・疲労・丈夫さ／wear・兆し・履歴・体力・mended・mendNoMaterial のどれも動かさない。新しい半径・閾値・移動や旅・記憶・在庫・修繕の所要時間は置いていない。MEND_MIN_ENERGY・MEND_ENERGY・MEND_EFFORT・MEND_SHARE・MEND_SKILL・MEND_REACH_M・DWELLING_REACH・reachableBands・兆しの段・量0の扱いは変えていない。', '');
  L.push('- 候補の延べは、mendThing が呼ばれた1回ごとに、気づいている兆し（noticedSign>0）のある本人の住まい／400m内の施設を、在場していた／していなかったに分けて数えた（体力不足などで材を採る前に false になる呼び出しも含む。直す物の選び方の比べとは別に数える）。以下の mendMat の「試みた延べ」などは、候補に残った対象（道具・在場していた住まい・施設）だけを数える（在場の判定が選び方に入ったため。前回までの mendMat の延べは在場の判定なしの数で、住まい・施設は意味が違う。道具は従来どおり）。', '');
  L.push('### 修繕の材を採る（mendMat:<対象>:。実行全体。Fatigue の mendThing。対策 mend）', '');
  for (const [thing, label] of [['道具', '道具（材は materials＝帯4。本人の持つ道具 a.hasTool）'], ['住まい', '住まい（材は人間 materials＝帯4・海の民 coral＝帯5・山の民 mistMoss＝帯1・2。本人の住まい a.dwelling）'], ['施設', '施設（材は materials＝帯4。本人から400m 内の建物 state.buildings。400m は従来のまま）']]) {
    L.push(`#### ${label}`, '');
    head('シード', '試みた延べ（種族別）', '試みた延べ（本人の帯域別）', '試みた延べ（材別）', '手の届く帯域に材の帯が含まれていた（種族別）', '手の届く帯域に材の帯が含まれていなかった（種族別）', '手の届く帯域に材の帯が含まれていた', '手の届く帯域に材の帯が含まれていなかった', '採れた件数（種族別）', '採れた件数（本人の帯域別）', '採れた件数（材別）', '採れた量（計）', '成立した件数（種族別）', '成立した件数（本人の帯域別）', '成立した件数（材別）', '手の届く範囲になく採らなかった', '手の届く範囲だったが量0だった', '範囲外で生態系減少・対象の変化・体力消費・mendNoMaterial が起きた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `mendMat:${thing}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), kv(pick(c, `${k}試みた延べ（材別）:`), 0), kv(pick(c, `${k}手の届く帯域に材の帯が含まれていた（種族）:`), 0), kv(pick(c, `${k}手の届く帯域に材の帯が含まれていなかった（種族）:`), 0), g(c, `${k}手の届く帯域に材の帯が含まれていた`), g(c, `${k}手の届く帯域に材の帯が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), kv(pick(c, `${k}採れた件数（材別）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}成立した件数（種族）:`), 0), kv(pick(c, `${k}成立した件数（本人の帯域）:`), 0), kv(pick(c, `${k}成立した件数（材別）:`), 0), g(c, `${k}手の届く範囲になく採らなかった`), g(c, `${k}手の届く範囲だったが量0だった`), g(c, `${k}範囲外で起きた:生態系減少・対象の変化・体力消費・mendNoMaterial`));
    }
    L.push('');
  }
  L.push('- 修繕（mendThing）の材は、直す本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。手の届く帯域にその材の帯がなければ、生態系の減少・道具／住まい／施設の変化・体力消費（8）・mendNoMaterial のどれも起こさず、成立しなかった（false）。手の届く範囲だったが量0の時は従来どおり mendNoMaterial を増やして false。MEND_MIN_ENERGY・MEND_ENERGY・MEND_EFFORT・MEND_SHARE・MEND_SKILL・MEND_REACH_M は変えていない。', '');
  L.push('- 試みた延べは、材を採る手前（直す対象があり、体力が MEND_MIN_ENERGY 以上）に届いた数。対象がない・体力不足で材を採る前に false になる分は含まない（従来から同じ順序）。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・本人の体力・直す対象（疲労・兆し・耐久）・mended・mendNoMaterial のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその対象の経路を通らなかったので未検証。洞窟の補強（CaveOmens の shoreUp）はこの欄に含まれない。', '');
  L.push('- 未接続：(1) 本人が直す住まい・施設に在場しているかは今回接続した（上の mendAt）。(2) 子に衣を作る場合の子の在場は今回接続した（clothAt）。(3) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(4) 他の harvestProduct の呼び出し先（CaveOmens の shoreUp、Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。', '');
  L.push('### 洞窟の補強の穴への在場（shoreAt:<対象>:。実行全体。CaveOmens の shoreUp。穴の縁から AT_VENUE_M=60m 以内にいる時だけ材の採取と補強へ進む）', '');
  head('シード', '対象', '穴が選ばれ体力条件を満たした延べ（種族別）', '着いていた（縁から60m以内）件数（種族別）', '着いていなかった（縁から60m超）件数（種族別）', '着いていないのに生態系・穴・体力・回数が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    for (const pk of ['予兆', '深い穴']) {
      const k = `shoreAt:${pk}:`;
      row(r.result.seed, pk, kv(pick(c, `${k}穴が選ばれ体力条件を満たした延べ（種族）:`), 0), kv(pick(c, `${k}着いていた（縁から60m以内）件数（種族）:`), 0), kv(pick(c, `${k}着いていなかった（縁から60m超）件数（種族）:`), 0), g(c, `${k}着いていないのに動いた:生態系減少・穴の変化・体力消費・回数の増加`));
    }
  }
  L.push('');
  L.push('- 洞窟の補強（shoreUp）は、気づいた予兆のある穴（nearestWarned）または落盤を経験した本人の近くの深い穴（nearestDeepHole）を既存の350m（NEAR_M。穴の縁から）で探して選んだあと、本人が選ばれた穴の縁から既存の「着いたとみなす距離」Venues.AT_VENUE_M（60m）以内にいる時だけ、既存の材の採取（下の shoreMat）と補強へ進む。350m以内でも60m超なら、生態系・穴の丈夫さ・shoredUntil・履歴・体力・shored・mended.cave のどれも動かさず、成立しなかった（false）。新しい半径・閾値・移動や旅・記憶・在庫・補強の所要時間は置いていない。体力25以上・reachableBands・SHORE_EFFORT・SHORE_ENERGY・SHORE_GAIN・NEAR_M・予兆の段と距離・量0の扱いは変えていない。', '');
  L.push('- 「穴が選ばれ体力条件を満たした延べ」は、穴が見つかり体力が25以上で、在場の判定の手前に届いた数。「着いていないのに…動いた」は、着いていなかった試みのあとに材の種の生態系・本人の体力・穴の丈夫さ・shoredUntil・履歴・shored・mended.cave のどれかが動いた件数（構造上0。測定のためだけで判断には戻さない）。延べが0ならこの経路を通らなかったので未検証。', '');
  L.push('- 以下の shoreMat の「試みた延べ」などは、今回から「穴に着いていた本人の試み」だけを数える（在場の判定より後ろで数えるため。前回までのレポートの shoreMat の延べは在場の判定なしの数で、意味が違う）。', '');
  L.push('### 洞窟の補強の材を採る（shoreMat:<対象>:。実行全体。CaveOmens の shoreUp。対策 shore_up）', '');
  for (const [pick1, label] of [['予兆', '気づいた予兆のある穴（nearestWarned。材は materials＝黒木マングローブ・帯4）'], ['深い穴', '近くの深い穴（落盤を経験した本人が nearestDeepHole で探した穴。材は同じく帯4）']]) {
    L.push(`#### ${label}`, '');
    head('シード', '試みた延べ（種族別）', '試みた延べ（本人の帯域別）', '手の届く帯域に帯4が含まれていた（種族別）', '手の届く帯域に帯4が含まれていなかった（種族別）', '手の届く帯域に帯4が含まれていた', '手の届く帯域に帯4が含まれていなかった', '採れた件数（種族別）', '採れた件数（本人の帯域別）', '採れた量（計）', '成立した件数（種族別）', '成立した件数（本人の帯域別）', '手の届く範囲になく採らなかった', '手の届く範囲だったが量0だった', '範囲外で生態系減少・穴の変化・体力消費・回数の増加が起きた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `shoreMat:${pick1}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), kv(pick(c, `${k}手の届く帯域に帯4が含まれていた（種族）:`), 0), kv(pick(c, `${k}手の届く帯域に帯4が含まれていなかった（種族）:`), 0), g(c, `${k}手の届く帯域に帯4が含まれていた`), g(c, `${k}手の届く帯域に帯4が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}成立した件数（種族）:`), 0), kv(pick(c, `${k}成立した件数（本人の帯域）:`), 0), g(c, `${k}手の届く範囲になく採らなかった`), g(c, `${k}手の届く範囲だったが量0だった`), g(c, `${k}範囲外で起きた:生態系減少・穴の変化・体力消費・回数の増加`));
    }
    L.push('');
  }
  L.push('- 洞窟の補強（shoreUp）の材は、補強する本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。materials は黒木マングローブ（帯4）だけ。手の届く帯域に帯4がなければ、生態系の減少・穴の丈夫さ・shoredUntil・履歴・体力消費（SHORE_ENERGY）・shored・mended.cave のどれも起こさず、成立しなかった（false）。手の届く範囲だったが量0の時は従来どおり何も変えず false。体力25以上・SHORE_EFFORT・SHORE_ENERGY・SHORE_GAIN・NEAR_M は変えていない。', '');
  L.push('- 試みた延べは、材を採る手前（補強する穴が見つかり、体力が25以上）に届いた数。穴がない・体力不足で材を採る前に false になる分は含まない（従来から同じ順序）。「予兆」は気づいた予兆のある穴が選ばれた分、「深い穴」は気づいた予兆がなく、落盤を経験した本人が近くの深い穴を選んだ分。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・本人の体力・穴の丈夫さ・shoredUntil・履歴・shored・mended.cave のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。', '');
  L.push('- 未接続：(1) 補強する穴そのものへの在場は今回接続した（上の shoreAt）。(2) 住まい自体・施設自体への在場、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(3) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(4) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。', '');
  L.push('### 人間の自立欲の採取（forageMat:。実行全体。Desires の forageForSelf の人間の経路。rawFood は帯1〜6に種がある）', '');
  head('シード', '試みた延べ（本人の帯域別）', '手の届く帯域に rawFood の種が含まれていた', '手の届く帯域に rawFood の種が含まれていなかった', '採れた件数（本人の帯域別）', '採れた量（計）', '採れた種の帯域別内訳（本人の帯域:種の帯域。量）', '手の届く範囲になく採らなかった', '手の届く範囲だったが量0だった', '範囲外で生態系減少・パーツの付与・満腹・体力・forages が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'forageMat:';
    row(r.result.seed, kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), g(c, `${k}手の届く帯域に rawFood の種が含まれていた`), g(c, `${k}手の届く帯域に rawFood の種が含まれていなかった`), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}採れた種の帯域別内訳（本人の帯域:種の帯域）:`), 3), g(c, `${k}手の届く範囲になく採らなかった`), g(c, `${k}手の届く範囲だったが量0だった`), g(c, `${k}範囲外で起きた:生態系減少・パーツの付与・満腹・体力・forages`));
  }
  L.push('');
  L.push('- 人間の自立欲の採取（forageForSelf）の食料は、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の rawFood だけを harvestProduct へ渡して採る。手の届く帯域に rawFood の種がなければ、生態系の減少・パーツの付与・満腹・体力消費（4）・forages・自立欲の充足のどれも起こさず戻る（量0の時と同じ既存の扱い）。体力25以上・FORAGE_EFFORT・FORAGE_SATIETY・体力消費4は変えていない。海・山の民の feedSelf の経路は今回の対象でなく、変えていない（この表の欄にも含まれない）。', '');
  L.push('- 試みた延べは、体力25以上の人間が自立欲で採取に届いた数（体力不足で最初に戻る分は含まない。従来から同じ順序）。「範囲外で…起きた」は、試みのあと手の届く帯域の外の rawFood の生態系・その種の personalTaken（パーツの付与の台帳）が動いた件数、または何も採れなかったのに満腹・体力・forages が動いた件数（構造上0）。試みた延べが0ならその経路を通らなかったので未検証。rawFood は帯1〜6のすべてに種があるので、どの位置の本人にも rawFood の帯が1つ以上は手の届く帯域に含まれる（含まれなかった件数は構造上0に近い）。', '');
  L.push('- 未接続：(1) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(2) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(3) 他の harvestProduct の呼び出し先（ConceptEmergence の蓄え場・NecessityConcepts の衣の材の溜め場の担い手は接続済み。残りは IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。', '');
  for (const prod of ['rawFood', 'herbs']) {
    L.push(`### 蓄え場の担い手の採取（cacheForage:${prod}:。実行全体。ConceptEmergence の溜め場×運び物。${prod === 'rawFood' ? '飢えが動機' : '傷・毒が動機'}）`, '');
    head('シード', '試みた延べ（担い手の種族別）', '試みた延べ（担い手の帯域別）', `手の届く帯域に ${prod} の種が含まれていた`, `手の届く帯域に ${prod} の種が含まれていなかった`, '採れた件数（種族別）', '採れた件数（担い手の帯域別）', '採れた量（計）', '採れた種の帯域別内訳（担い手の帯域:種の帯域。量）', '手の届く範囲になく集めなかった', '手の届く範囲だったが量0だった', '上限で切れて蓄えに入らなかった量（計）', '範囲外で生態系減少・蓄え・体力が動いた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `cacheForage:${prod}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), g(c, `${k}手の届く帯域に${prod}の種が含まれていた`), g(c, `${k}手の届く帯域に${prod}の種が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}採れた種の帯域別内訳（本人の帯域:種の帯域）:`), 3), g(c, `${k}手の届く範囲になく集めなかった`), g(c, `${k}手の届く範囲だったが量0だった`), f(g(c, `${k}上限で切れて蓄えに入らなかった量（計。生態系からは減ったまま）`), 3), g(c, `${k}範囲外で起きた:生態系減少・蓄え・体力`));
    }
    L.push('');
  }
  L.push('- 蓄え場の担い手の採取（ConceptEmergence.runEffects の溜め場×運び物のうち、海・山の民の生理が動機のもの（NativeConcepts）と曝露が動機のもの（NecessityConcepts）を除く経路）は、担い手 keeper の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の産出物（rawFood／herbs）だけを harvestProduct へ渡して集める。手の届く帯域にその産出物の種がなければ、生態系の減少・inst.stock の変化・担い手の体力消費のどれも起こさない。手の届く帯域だった場合は従来どおり（量0でも体力を1使う・inst.stock を CACHE_CAP=5 で切る）で、keeper.energy>30・CACHE_EFFORT・体力消費1の値は変えていない。飢えた近くの人が溜め場から食べる経路・治療者が薬草を取る drawConceptHerbs・印・当番などの他の効き目は変えていない。', '');
  L.push('- 試みた延べは、担い手がいて inst.stock < CACHE_CAP かつ体力30超の時に集める手前まで届いた数（これらを満たさない分は含まない。従来から同じ条件）。herbs は無影シダの帯2だけに種がある（rawFood は帯1〜6）。「範囲外で…起きた」は、試みのあと手の届く帯域の外のその産出物の生態系が減った件数、または手の届く帯域になかったのに蓄え・体力が動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。', '');
  L.push('- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(2) 担い手が実体 inst の場所自体に在場しているかは広げていない（担い手の位置と inst.x/y の距離は問わない）。(3) CACHE_CAP で切れて蓄えに入らなかった分は、生態系から減ったまま行き先がない（従来から同じ。上の「上限で切れて蓄えに入らなかった量」に生の量を出すだけ）。(4) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(5) 他の harvestProduct の呼び出し先（IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。概念の発明・存続・後継者など第3段階の仕組み自体も広げていない。', '');
  for (const [mat, who] of [['reeds', '人間'], ['coral', '海の民'], ['mistMoss', '山の民']]) {
    L.push(`### 衣の材の溜め場の担い手の採取（storeForage:${mat}:。実行全体。NecessityConcepts の溜め場×運び物×曝露。担い手が${who}の材）`, '');
    head('シード', '試みた延べ（担い手の種族別）', '試みた延べ（担い手の帯域別）', `手の届く帯域に ${mat} の種が含まれていた`, `手の届く帯域に ${mat} の種が含まれていなかった`, '採れた件数（種族別）', '採れた件数（担い手の帯域別）', '採れた量（計）', '採れた種の帯域別内訳（担い手の帯域:種の帯域。量）', '手の届く範囲になく集めなかった', '手の届く範囲だったが量0だった', '上限で切れて蓄えに入らなかった量（計）', '範囲外で生態系減少・蓄え・体力が動いた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `storeForage:${mat}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), g(c, `${k}手の届く帯域に${mat}の種が含まれていた`), g(c, `${k}手の届く帯域に${mat}の種が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}採れた種の帯域別内訳（本人の帯域:種の帯域）:`), 3), g(c, `${k}手の届く範囲になく集めなかった`), g(c, `${k}手の届く範囲だったが量0だった`), f(g(c, `${k}上限で切れて蓄えに入らなかった量（計。生態系からは減ったまま）`), 3), g(c, `${k}範囲外で起きた:生態系減少・蓄え・体力`));
    }
    L.push('');
  }
  L.push('- 衣の材の溜め場の担い手の採取（NecessityConcepts.runClothingStore。曝露が動機の溜め場×運び物）は、担い手 keeper の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の、担い手の種族の衣の材（人間 reeds＝帯4、海の民 coral＝帯5、山の民 mistMoss＝帯1・2）だけを harvestProduct へ渡して集める。手の届く帯域にその材の種がなければ、生態系の減少・inst.stock の変化・担い手の体力消費のどれも起こさない。手の届く帯域だった場合は従来どおり（量0でも体力を1使う・inst.stock を STORE_CAP=5 で切る）で、keeper.energy>30・STORE_EFFORT=0.4・体力消費1・CLOTH_UNIT=0.6・EXPOSED=0.2 の値は変えていない。溜め場の近くの同じ種族の者が材を受け取って衣を仕立てる経路と、その距離・曝露・衣の条件は変えていない。', '');
  L.push('- 試みた延べは、担い手がいて inst.stock < STORE_CAP かつ体力30超の時に集める手前まで届いた数（これらを満たさない分は含まない。従来から同じ条件）。「範囲外で…起きた」は、試みのあと手の届く帯域の外のその材の生態系が減った件数、または手の届く帯域になかったのに蓄え・体力が動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。', '');
  L.push('- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(2) 担い手が実体 inst の場所自体に在場しているかは広げていない（担い手の位置と inst.x/y の距離は問わない）。(3) STORE_CAP で切れて蓄えに入らなかった分は、生態系から減ったまま行き先がない（従来から同じ。上の「上限で切れて蓄えに入らなかった量」に生の量を出すだけ）。(4) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(5) 他の harvestProduct の呼び出し先（IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。概念の発明・存続・後継者など第3段階の仕組み自体も広げていない。', '');
  L.push('### 漁師・猟師の野生の食料の採取（fishWild:。実行全体。IndustrySupplyChainEngine の deliverWorkerFood の fisher_hunter。人間）', '');
  head('シード', '試みた延べ（種族別）', '試みた延べ（本人の帯域別）', '手の届く帯域に rawFood の種が含まれていた', '手の届く帯域に rawFood の種が含まれていなかった', '採れた件数（種族別）', '採れた件数（本人の帯域別）', '採れた量（計）', '採れた種の帯域別内訳（本人の帯域:種の帯域。量）', '手の届く範囲になく獲らなかった', '手の届く範囲だったが量0だった', '範囲外で生態系の減少・パーツの台帳が動いた', '範囲外なのに蓄えの品目・パーツが動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'fishWild:';
    row(r.result.seed, kv(pick(c, `${k}試みた延べ（種族）:`), 0), kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), g(c, `${k}手の届く帯域に rawFood の種が含まれていた`), g(c, `${k}手の届く帯域に rawFood の種が含まれていなかった`), kv(pick(c, `${k}採れた件数（種族）:`), 0), kv(pick(c, `${k}採れた件数（本人の帯域）:`), 0), f(g(c, `${k}採れた量（計）`), 3), kv(pick(c, `${k}採れた種の帯域別内訳（本人の帯域:種の帯域）:`), 3), g(c, `${k}手の届く範囲になく獲らなかった`), g(c, `${k}手の届く範囲だったが量0だった`), g(c, `${k}範囲外で生態系の減少・パーツの台帳が動いた`), g(c, `${k}範囲外なのに蓄えの品目・パーツが動いた`));
  }
  L.push('');
  L.push('- 漁師・猟師の野生の食料の採取（deliverWorkerFood の fisher_hunter。周期6 Tick。atWorkNow の間だけ supplyProgress が進み、一巡した時に harvestWildFood を呼ぶ。海・山の民の食料職は手前で分かれるのでこの分岐へ届くのは人間）は、一巡した時の本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫・働いた帯域の台帳は置いていない）の rawFood だけを harvestWildFood → harvestProduct へ渡して獲る。手の届く帯域に rawFood の種がなければ、生態系の減少・a.larder の品目・partsTaker のパーツのどれも動かない。手の届く帯域だった場合の既存の扱いと値（周期6 Tick・WILD_HARVEST_PER_WORKER=3.55・FISHING_GROUNDS=10・土地ごとの混み合い・days と workCapacity・品目の割り当て・partsTaker・仕事の一巡り・自給分と余りの測定・量0の扱い）は変えていない。', '');
  L.push('- 試みた延べは、漁師・猟師が仕事の周期を一巡して野生の食料を獲る手前まで届いた数。「範囲外で…動いた」は、試みのあと手の届く帯域の外の rawFood の生態系・その種の personalTaken（パーツの台帳）が動いた件数。「範囲外なのに蓄えの品目・パーツが動いた」は、手の届く帯域に rawFood の種がなかったのに a.larder の生食料合計・手元の素材が動いた件数（構造上0）。rawFood は帯1〜6のすべてに種があるので、どの位置の本人にも手の届く帯域に rawFood の帯が1つ以上は含まれる（含まれなかった件数は構造上0に近い）。試みた延べが0ならその経路を通らなかったので未検証（人間が0人・仕事場に着いた漁師・猟師がいない場合を含む）。人口・着火数を出すためにこの経路へ寄せてはいない。', '');
  L.push('- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても獲れる）。(2) 周期の途中で仕事場や職が変わった分を帯域別に配ることはしていない（一巡した時の現在位置だけで決める）。(3) MacroTick で workedTicks を集計する runPrimaryIndustry の林業・漁師副産物の harvestProduct（materials・reeds・herbs・mistMoss・coral）は、集計時点の位置が働いた場所とは限らないので今回は現在位置で切っていない。(4) 養殖・農耕・牧畜の栽培生産、海の民の eatSeaBiomass の SEA_BANDS は広げていない。(5) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場、担い手が実体の場所自体に在場しているかは広げていない。(6) 上限（CACHE_CAP・STORE_CAP など）で切れて蓄えに入らなかった分の行き先は広げていない。', '');
  for (const [route, label] of [['meal', '通常の食事（feedAbyssal）'], ['autonomy', '自立欲（feedSelf）'], ['work', '自給食料職（IndustrySupplyChainEngine の fisher_hunter・aquaculturist）']]) {
    L.push(`### 海のバイオマスを食べる（seaEat:${route}:。実行全体。NativeMetabolism の eatSeaBiomass。${label}）`, '');
    head('シード', '試みた延べ（本人の帯域別）', '手の届く海の帯域があった', '手の届く海の帯域がなかった', '食べられた件数（本人の帯域別）', '食べられた量（計）', '採れた種の帯域別内訳（本人の帯域:種の帯域。量）', '手の届く範囲になく食べなかった', '手の届く範囲だったが量0だった', '範囲外で生態系の減少・パーツの台帳が動いた', '共通部分が空なのに生態系・食料値・seaEaten・パーツが動いた');
    for (const r of withR) {
      const c = r.result.stage1.causal;
      const k = `seaEat:${route}:`;
      row(r.result.seed, kv(pick(c, `${k}試みた延べ（本人の帯域）:`), 0), g(c, `${k}手の届く海の帯域があった`), g(c, `${k}手の届く海の帯域がなかった`), kv(pick(c, `${k}食べられた件数（本人の帯域）:`), 0), f(g(c, `${k}食べられた量（計）`), 3), kv(pick(c, `${k}採れた種の帯域別内訳（本人の帯域:種の帯域）:`), 3), g(c, `${k}手の届く範囲になく食べなかった`), g(c, `${k}手の届く範囲だったが量0だった`), g(c, `${k}範囲外で生態系の減少・パーツの台帳が動いた`), g(c, `${k}共通部分が空なのに生態系・食料値・seaEaten・パーツが動いた`));
    }
    L.push('');
  }
  L.push('- 海のバイオマスを食べる経路（NativeMetabolism.eatSeaBiomass）は、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・漁師・猟師の野生食料・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫・働いた帯域の台帳は置いていない）と既存の SEA_BANDS=[5,6] の共通部分だけを harvestProduct へ渡す。共通部分が空なら0を返し、生態系の減少・食料値・seaEaten・パーツ・食事の記録（eaten・noteFood）のどれも起こさない。共通部分があった場合の既存の扱いと値（量0でも seaEaten に0を足す）と呼び出し側の条件（feedAbyssal／feedSelf の SEA_FEED_Y=0.68、食事の番と量、仕事の周期・atWorkNow・WILD_HARVEST_PER_WORKER・days・nativeDailyNeed・noteRound・ownFoodByJob、partsTaker）は変えていない。仕事場の workY（fisher_hunter 0.64・aquaculturist 0.66）も動かしていない。', '');
  L.push('- 試みた延べは、eatSeaBiomass が呼ばれた数（呼び出し側の既存条件を満たした分だけ。経路名 meal／autonomy／work は測定専用で判断には使わない）。「範囲外で…動いた」は、試みのあと手の届く帯域の外の SEA_BANDS の rawFood の生態系・その種の personalTaken（パーツの台帳）が動いた件数。「共通部分が空なのに…動いた」は、共通部分が空だった時に生態系・食料値・seaEaten・eaten・パーツが動いた件数（構造上0）。試みた延べが0ならその経路を通らなかったので未検証。', '');
  L.push('- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても食べられる）。(2) 周期の途中で仕事場や職が変わった分を帯域別に配ることはしていない（呼ばれた時の現在位置だけで決める）。(3) MacroTick で workedTicks を集計する runPrimaryIndustry の harvestProduct、養殖・農耕・牧畜の栽培生産は広げていない。(4) 山の民の霧・鉱物・潮珀は広げていない。(5) 家族の蓄え（feedFromSociety の kin）への在場、本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、建てる場所への在場、子に衣を作る場合の子の在場、担い手が実体の場所自体に在場しているかは広げていない。(6) 上限で切れて入らなかった分の行き先は広げていない。', '');
  L.push('### 山の民が鉱物（帯1の分解者層の栄養塩）を吸う（mineral:。実行全体。NativeMetabolism の feedHighlander の y<PEAK_Y の経路）', '');
  head('シード', '試みた延べ（本人のパッチ別）', '吸えた件数（本人のパッチ別）', '吸えた量（栄養塩の計）', '足元のセルが量0だった', '足元以外のパッチの栄養塩が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'mineral:';
    row(r.result.seed, kv(pick(c, `${k}試みた延べ（本人のパッチ）:`), 0), kv(pick(c, `${k}吸えた件数（本人のパッチ）:`), 0), f(g(c, `${k}吸えた量（栄養塩の計）`), 4), g(c, `${k}足元のセルが量0だった`), g(c, `${k}足元以外のパッチの栄養塩が動いた`));
  }
  L.push('');
  L.push('- 山の民の鉱物の経路（feedHighlander の y<PEAK_Y=0.16 で霧を吸った後も want が残る時）は、帯1の行のうち本人のx位置にあるパッチ（DecomposerLayer.patchAt(a.x, row.length)。濁りなど分解者層の他の読みと同じ既存の位置の引き方）のセルだけから吸う。従来の個体IDでセルを選ぶ引き方（row[a.id % row.length]）はやめた。足元のセルの栄養塩が0なら他のパッチに残っていても何も吸わず、食料値・mineralsTaken も動かない（量0の既存の扱い）。新しい半径・閾値・移動や旅・記憶・在庫は置いていない。RIDGE_Y=0.28・PEAK_Y・霧の条件と量・MINERAL_TAKE・MINERAL_NUTRITION・want・mineralsTaken・eat・潮珀の経路は変えていない。', '');
  L.push('- 試みた延べは、山の民が霧を吸ってもなお want が残り、かつ y<PEAK_Y で鉱物を吸う手前まで届いた数。「足元以外のパッチの栄養塩が動いた」は、吸った前後で本人のパッチ以外の帯1の栄養塩の合計が動いた件数（構造上0。他の処理は同じ呼び出しの中では動かさない）。試みた延べが0ならその経路を通らなかったので未検証。', '');
  L.push('- 未接続：(1) 霧そのものはパッチごとの量を持たない（濃さは世界で1つ）。(2) 潮珀ノードの既存の距離判定（SHIOHAKU_REACH）は今回変えていない。(3) MacroTick の runPrimaryIndustry、養殖・農耕・牧畜の栽培生産は広げていない。(4) 家族の蓄えへの在場、本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所への在場、建てる場所への在場、子に衣を作る場合の子の在場、担い手が実体の場所自体に在場しているかは広げていない。(5) 生態系のパッチの帯域内のx位置は広げていない。(6) 上限で切れて入らなかった分の行き先は広げていない。', '');
  L.push('### 家族の蓄えを食べる時の持ち主の在場（kinAt:。実行全体。NativeMetabolism の feedFromSociety。持ち主の家族が本人から AT_VENUE_M=60m 以内にいる時だけ eatFromLarder で食べる）', '');
  head('シード', '自分の蓄えのあとも want が残って家族の列へ入った延べ（種族）', '同・判定に届く家族が1人もいなかった延べ（種族）', '不足があって家族の判定に届いた延べ（種族）', '同（種族・関係）', '在場していた延べ（種族・関係）', '在場していなかった延べ（種族・関係）', '在場する家族から食べられた件数（種族・関係）', '在場する家族から食べられた量（種族・関係）', '不在の家族を見送って残りの家族へ進んだ延べ（種族）', '見送りの後、在場する家族から食べられた延べ（種族）', '不在なのに家族の蓄え・食料源泉が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'kinAt:';
    row(r.result.seed, kv(pick(c, `${k}自分の蓄えのあとも want が残って家族の列へ入った延べ（種族）:`), 0), kv(pick(c, `${k}家族の列へ入ったが判定に届く家族が1人もいなかった延べ（種族）:`), 0), kv(pick(c, `${k}不足があって家族の判定に届いた延べ（種族）:`), 0), kv(pick(c, `${k}不足があって家族の判定に届いた延べ（種族・関係）:`), 0), kv(pick(c, `${k}家族が在場していた延べ（種族・関係）:`), 0), kv(pick(c, `${k}家族が在場していなかった延べ（種族・関係）:`), 0), kv(pick(c, `${k}在場する家族から食べられた件数（種族・関係）:`), 0), kv(pick(c, `${k}在場する家族から食べられた量（種族・関係）:`), 3), kv(pick(c, `${k}不在の家族を見送って残りの家族へ進んだ延べ（種族）:`), 0), kv(pick(c, `${k}不在の家族の見送りの後、在場する家族から食べられた延べ（種族）:`), 0), g(c, `${k}不在なのに家族の蓄え・食料源泉が動いた`));
  }
  L.push('');
  L.push('- 家族の蓄え（feedFromSociety の kin。自分の蓄え（海の民は肉から先）で足りない時だけ、伴侶・母・父の順）は、条件・順・eatFromLarder の扱いを従来のままにして、持ち主の家族が本人から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ食べられる。不在の家族は、その家族の larder・食料源泉・本人の食料値のどれも動かさずに見送り、残りの家族を既存の順で続けて見る。自分の蓄え・want の計算・買う条件と順・自然の食料源・食料値への換算と値は変えていない。新しい半径・閾値・優先順位・同意や交渉・移動や旅・記憶・在庫・食事の所要時間は置いていない。', '');
  L.push('- 「家族の列へ入った延べ」は、自分の蓄えで足りず、家族の列を見る処理へ入った回数（byId がある場合）。その内「判定に届く家族が1人もいなかった」は、伴侶・母・父の id がいずれも実在しなかった回数。延べは、自分の蓄えのあとも want が残り、伴侶・母・父のそれぞれの id が実在する個体を指していて、その家族の判定に届いた1回ごとの数（その前の家族で足りて止まった分、id が無い・世界にいない家族は含まない）。「不在なのに…動いた」は、不在の家族を見送る間に家族の蓄えの品目の合計・食料源泉の合計が動いた件数（構造上0。経路を通らなければ未検証）。量は eatFromLarder が返した取れた量の合計。見送りの延べ・見送りの後の延べ・不在の件数は測定のためだけで、判断には戻していない。延べが0ならその経路を通らなかったので未検証（海の民の kin は実走で0）。人口・食料・着火の件数を出すために距離や値は動かしていない。', '');
  L.push('- 未接続：人間の食事や扶養の別経路、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 人間の家族の蓄えを食べる時の持ち主の在場（kinAtH:。実行全体。PopulationCarryingCapacity の processFoodConsumptionAndRegime。持ち主の家族が本人から AT_VENUE_M=60m 以内にいる時だけ eatFromLarder で食べる）', '');
  head('シード', '自分の蓄えのあとも不足があって家族の列へ入った延べ', '同・判定に届く家族が1人もいなかった延べ', '不足があって家族の判定に届いた延べ', '同（関係）', '在場していた延べ（関係）', '在場していなかった延べ（関係）', '在場する家族から食べられた件数（関係）', '在場する家族から食べられた量（関係）', '不在の家族を見送って残りの家族へ進んだ延べ', '見送りの後、在場する家族から食べられた延べ', '不在なのに家族の蓄え・食料源泉・foodFromParent・given・扶養の測定が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'kinAtH:';
    row(r.result.seed, g(c, `${k}自分の蓄えのあとも不足があって家族の列へ入った延べ`), g(c, `${k}家族の列へ入ったが判定に届く家族が1人もいなかった延べ`), g(c, `${k}不足があって家族の判定に届いた延べ`), kv(pick(c, `${k}不足があって家族の判定に届いた延べ（関係）:`), 0), kv(pick(c, `${k}家族が在場していた延べ（関係）:`), 0), kv(pick(c, `${k}家族が在場していなかった延べ（関係）:`), 0), kv(pick(c, `${k}在場する家族から食べられた件数（関係）:`), 0), kv(pick(c, `${k}在場する家族から食べられた量（関係）:`), 3), g(c, `${k}不在の家族を見送って残りの家族へ進んだ延べ`), g(c, `${k}不在の家族の見送りの後、在場する家族から食べられた延べ`), g(c, `${k}不在なのに家族の蓄え・食料源泉・foodFromParent・given・扶養の測定が動いた`));
  }
  L.push('');
  L.push('- 人間の家族の蓄え（人間が自分の蓄え（子を養う親は子の分 keepForChildren を残して）で足りない時だけ、伴侶・母・父の順で、人間の家族だけ）は、条件・順・eatFromLarder・cs.foodFromParent・dispose の given・扶養の測定（self:家族への扶養（手元の食料を分けた））の扱いを従来のままにして、持ち主の家族が本人から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ食べられる。不在の家族は、その家族の larder・食料源泉・cs.foodFromParent・仕事の一巡りの given・扶養の測定・本人の食料値のどれも動かさずに見送り、残りの家族を既存の順で続けて見る。keepForChildren・want の計算・familyNeed と childHungry の数え方・その後の買う・交換・子の分を持ち帰る・親が子の分を買う・施しの条件と順・食料値への換算と値は変えていない。新しい半径・閾値・優先順位・同意や交渉・移動や旅・記憶・在庫・食事の所要時間は置いていない。', '');
  L.push('- 延べは、自分の蓄えのあとも want が残り、伴侶・母・父のそれぞれの id が実在する人間を指していて、その家族の判定に届いた1回ごとの数（その前の家族で足りて止まった分、id が無い・世界にいない・人間でない家族は含まない）。「不在なのに…動いた」は、不在の家族を見送る間に家族の蓄えの品目の合計・人間の食料源泉の合計・cs.foodFromParent・家族の仕事の一巡りの left と given・扶養の測定が動いた件数（構造上0。経路を通らなければ未検証）。見送りの延べ・見送りの後の延べ・不在の件数は測定のためだけで、判断には戻していない。延べが0ならその経路を通らなかったので未検証（人間が0人の実走では通らない）。人口・食料・着火の件数を出すために距離や値は動かしていない。', '');
  L.push('- 未接続：親が子の分を買って食べさせる経路（buyFood の親子の在場）、familyNeed・childHungry が距離を問わず数えられること、後段の買う・交換・施し（施しは TRADE_REACH_M=2000m 内の余らせている人から取るので、家族の蓄えとは別の経路として、家族が遠くにいても施しの売り手として選ばれることがある。今回変えていない）、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 親が子の分を買って食べさせる時の親の在場（kinBuyH:。実行全体。PopulationCarryingCapacity の processFoodConsumptionAndRegime の子どもの経路。親が子から AT_VENUE_M=60m 以内にいる時だけ buyFood を呼ぶ）', '');
  head('シード', '不足があって親の列へ入った延べ', '同・判定に届く親が1人もいなかった延べ', '不足があって親の判定に届いた延べ', '同（関係）', '在場していた延べ（関係）', '在場していなかった延べ（関係）', '在場する親が買って食べさせた件数（関係）', '在場する親が買って食べさせた量（関係）', '不在の親を見送って残りの親へ進んだ延べ', '見送りの後、在場する親から買えた延べ', '不在なのに親の塩貨・食料源泉 bought・childBought・扶養の測定が動いた');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'kinBuyH:';
    row(r.result.seed, g(c, `${k}不足があって親の列へ入った延べ`), g(c, `${k}親の列へ入ったが判定に届く親が1人もいなかった延べ`), g(c, `${k}不足があって親の判定に届いた延べ`), kv(pick(c, `${k}不足があって親の判定に届いた延べ（関係）:`), 0), kv(pick(c, `${k}親が在場していた延べ（関係）:`), 0), kv(pick(c, `${k}親が在場していなかった延べ（関係）:`), 0), kv(pick(c, `${k}在場する親が買って食べさせた件数（関係）:`), 0), kv(pick(c, `${k}在場する親が買って食べさせた量（関係）:`), 3), g(c, `${k}不在の親を見送って残りの親へ進んだ延べ`), g(c, `${k}不在の親の見送りの後、在場する親から買えた延べ`), g(c, `${k}不在なのに親の塩貨・食料源泉 bought・childBought・扶養の測定が動いた`));
  }
  L.push('');
  L.push('- 親が子の分を買う経路（子ども＝purchasedFoodShare が0の人間が、自分の蓄えと家族の蓄えで足りない時、母・父の順に、人間の親で塩貨のある親について buyFood を呼ぶ）は、条件・順・buyFood の内部・noteFood の bought・cs.carry.childBought・扶養の測定（self:家族への扶養（親が買って食べさせた））・その後の子の施し（receiveCharity）の条件と順を従来のままにして、親が子から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ買って食べさせられる。不在の親は、buyFood 自体を呼ばず、親の塩貨・売り手の蓄えと塩貨・価格の覚え・売り手不在や不足の記録・食料源泉 bought・cs.carry.childBought・扶養の測定・子の食料値のどれも動かさずに見送り、残りの親を既存の順で続けて見る。新しい半径・閾値・優先順位・同意や交渉・移動や旅・配達・記憶・在庫・食事の所要時間は置いていない。', '');
  L.push('- 延べは、子どもが自分の蓄えと家族の蓄えのあとも want が残って親の列へ入った回数（入った延べ）と、その中で母・父のどちらも人間で塩貨のある親として実在しなかった回数、母・父それぞれの判定に届いた1回ごとの数（その前の親で足りて止まった分、塩貨のない・人間でない・実在しない親は含まない）。「不在なのに…動いた」は、不在の親を見送る間に親の塩貨・価格の覚え・売り手不在の記録・cs.foodBought・cs.foodCharity・食料源泉 bought・childBought・扶養の測定が動いた件数（構造上0。経路を通らなければ未検証）。見送りの延べ・見送りの後の延べ・不在の件数は測定のためだけで、判断には戻していない。延べが0ならその経路を通らなかったので未検証（人間が0人の実走では通らない）。人口・食料・着火の件数を出すために距離や値は動かしていない。', '');
  L.push('- 未接続：familyNeed・childHungry が距離を問わず数えられること、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m（売り手の選び方・値段・施し分を含む。親が不在でも、その後の子の施しは近くの余らせている人から従来どおり取る）、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 亡くなった人の衣の受け渡し（clothInh:。実行全体。Exposure の passOnClothing。受け手が亡くなった人から AT_VENUE_M=60m 以内にいる時だけ衣が移る）', '');
  head('シード', 'passOnClothing に届いた延べ', 'bare な相続人の判定に届いた延べ', '相続人が在場していた延べ', '相続人が在場していなかった延べ', '不在の相続人を見送った延べ', '見送りの後に在場する相続人へ渡せた件数', '伴侶の後段に入った延べ', '伴侶の後段に届いた延べ（伴侶が bare）', '伴侶が在場していた延べ', '伴侶が在場していなかった延べ', '相続人へ渡せた件数', '伴侶へ渡せた件数', '見送りの後に在場する伴侶へ渡せた件数', '受け手がおらず false だった延べ', '不在なのに亡くなった人や受け手の衣・clothingSpecies・clothingInherited が動いた件数');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'clothInh:';
    row(r.result.seed, g(c, `${k}passOnClothing に届いた延べ`), g(c, `${k}bare な相続人の判定に届いた延べ`), g(c, `${k}相続人が在場していた延べ`), g(c, `${k}相続人が在場していなかった延べ`), g(c, `${k}不在の相続人を見送った延べ`), g(c, `${k}不在の人の見送りの後、在場する相続人へ渡せた件数`), g(c, `${k}伴侶の後段に入った延べ`), g(c, `${k}伴侶の後段に届いた延べ`), g(c, `${k}伴侶が在場していた延べ`), g(c, `${k}伴侶が在場していなかった延べ`), g(c, `${k}相続人へ渡せた件数`), g(c, `${k}伴侶へ渡せた件数`), g(c, `${k}不在の人の見送りの後、在場する伴侶へ渡せた件数`), g(c, `${k}受け手がおらず false だった延べ`), g(c, `${k}不在なのに亡くなった人や受け手の衣・clothingSpecies・clothingInherited が動いた件数`));
  }
  L.push('');
  L.push('- 亡くなった人の衣の受け渡し（Inheritance.inheritOnDeath が人間の亡くなった人の clothing > 0.1 の時に passOnClothing を呼ぶ）は、dead.clothing > 0.1 の条件・bare 条件・heirsOf の選び方と順・移す衣と clothingSpecies の値・dead.clothing を0にすること・clothingInherited・受け手がいない時の false と呼び出し側の clothingLostAtDeath の既存の扱いを従来のままにして、衣を受け取れるのは、受け手が亡くなった人から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ。heirs の列は既存の順のまま見て、bare 条件に合っても不在の人は何も動かさずに見送り、残りの人を続けて見る。在場する bare な相続人がいなければ、既存の伴侶への後段も、伴侶が bare で在場している時だけ。新しい半径・閾値・優先順位・同意や交渉・移動や旅・配達・記憶・遺物としての衣の保管・所要時間は置いていない。', '');
  L.push('- 延べは、passOnClothing に届いた1回ごとの数（dead.clothing が0.1以下で返った分も届いた延べには入る）。bare な相続人の判定に届いた延べは heirs の中で bare 条件に合った人を見た回数（最初の在場する人で止まる）。伴侶が相続人の列にもいる時は、相続人として不在と見た後、伴侶の後段でも見るので、同じ人が両方に数えられる。「不在なのに…動いた件数」は、不在の人を見送る間に亡くなった人の衣・clothingSpecies・clothingInherited や見送った受け手の衣・clothingSpecies が動いた件数（構造上0。経路を通らなければ未検証）。測定のための値は判断には戻していない。延べが0ならその経路を通らなかったので未検証（人間が0人の実走では通らない）。人口・衣・着火の件数を出すために距離や値は動かしていない。', '');
  L.push('- 未接続：塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、familyNeed・childHungry が距離を問わず数えられること、gestationRate が伴侶の蓄え・塩貨・childHungry を読むこと、子の出生位置、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、拠点が整った後の moveIn や既存拠点への移り、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 出産時の食料支払い（birthF:。実行全体。PopulationCarryingCapacity の payBirthFood。母の蓄えで足りない残りは、父が母から AT_VENUE_M=60m 以内にいる時だけ父の蓄えから取る）', '');
  head('シード', 'payBirthFood に届いた延べ', '同（種族）', '母の蓄えだけで足りた延べ', '母の蓄えで足りず父の判定に届いた延べ', '同（種族）', '父がいなかった延べ', '父が在場していた延べ', '父が在場していなかった延べ', '同（種族）', '在場する父の蓄えから取れた件数', '在場する父の蓄えから取れた量', '母の蓄えから取れた量', '合計が BIRTH_FOOD_COST に足りなかった延べ', '不在なのに父の蓄えが動いた件数');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const k = 'birthF:';
    row(r.result.seed, g(c, `${k}payBirthFood に届いた延べ`), kv(pick(c, `${k}payBirthFood に届いた延べ（種族）:`), 0), g(c, `${k}母の蓄えだけで足りた延べ`), g(c, `${k}母の蓄えで足りず父の判定に届いた延べ`), kv(pick(c, `${k}母の蓄えで足りず父の判定に届いた延べ（種族）:`), 0), g(c, `${k}父がいなかった延べ`), g(c, `${k}父が在場していた延べ`), g(c, `${k}父が在場していなかった延べ`), kv(pick(c, `${k}父が在場していなかった延べ（種族）:`), 0), g(c, `${k}在場する父の蓄えから取れた件数`), g(c, `${k}在場する父の蓄えから取れた量`), g(c, `${k}母の蓄えから取れた量`), g(c, `${k}合計が BIRTH_FOOD_COST に足りなかった延べ`), g(c, `${k}不在なのに父の蓄えが動いた件数`));
  }
  L.push('');
  L.push('- 出産時の食料支払い（同種の組で胎が reqTime に達した時に payBirthFood が呼ばれる。異種の組はこの支払いを通らない）は、BIRTH_FOOD_COST・母の蓄えを先に取る順・takeFood の品目の選び方・ある分だけ取り足りなくても出産が進む既存の扱い（戻り値 true）・出産・お産・新生児のその後の処理と値を従来のままにして、母の蓄えで足りない残りを父の蓄えから取れるのは、父が母から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ。父が不在の時は父の蓄えのどの品目も動かさず、母の蓄えにある分だけで出産は進む。新しい半径・閾値・優先順位・同意や交渉・移動や旅・配達・記憶・在庫・出産の所要時間は置いていない。', '');
  L.push('- 延べは、payBirthFood に届いた1回ごとの数（母の蓄えだけで足りて止まった分は「母の蓄えで足りず父の判定に届いた延べ」に入らない）。「不在なのに父の蓄えが動いた件数」は、父が不在と判定された呼び出しで、関数の入りから出までに父の蓄えの品目の合計が動いた件数（構造上0。経路を通らなければ未検証）。測定のための値は判断には戻していない。延べが0ならその経路を通らなかったので未検証。人口・出生数・着火の件数を出すために距離や値は動かしていない。', '');
  L.push('- 未接続：familyNeed・childHungry が距離を問わず数えられること、gestationRate が伴侶の蓄え・塩貨・childHungry を読むこと、子の出生位置、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。', '');
  L.push('### 治療・出産介助・新生児ケアの在場（med:。実行全体）', '');
  head('シード', '件数');
  for (const r of withR) row(r.result.seed, kv(pick(r.result.stage1.causal, 'med:'), 0));
  L.push('');
  head('シード', '頼る治療者を決める対策（seek:）', '学習へ渡した混み具合（load:）');
  for (const r of withR) row(r.result.seed, kv(pick(r.result.stage1.causal, 'seek:'), 0), kv(pick(r.result.stage1.causal, 'load:'), 0));
  L.push('', '- seek:：学習の対策 seek_skilled_healer。候補は本人が覚えている出来事（fidelity 0.3 以上）に出てくる人だけ。load:：患者本人から60m 内の患者数（本人を含む）と在場の治せる人数の帯と最大。careDemand は観測用（判断の読み手なし）。', '');
  head('シード', '治療 計', '回復', '失敗', '物資なしの失敗', '物資なしでなければ治った', '未治療', '物資の出どころ', '出産 介助者あり/なし', '新生児 ケアあり/なし');
  for (const r of withR) {
    const m = r.result.medical;
    if (!m) { row(r.result.seed, 'n/a'); continue; }
    row(r.result.seed, m.treated, m.cured, m.failed, m.failedNoSupply, m.failedOnlySupply, m.untreated, kv(m.supplyFrom, 0), `${m.birthsWithHealer.births}/${m.birthsWithoutHealer.births}`, `${m.newbornsWithHealer.checked}/${m.newbornsWithoutHealer.checked}`);
  }
  L.push('');
  sectionFunnel(withR, kv, pick, g);
}

/** 着火漏斗・人間同士の漏斗・需要の接触経路・海・山の民の仕事・自給の分解（第1段階の追加修正） */
function sectionFunnel(withR, kv, pick, g) {
  L.push('## 着火漏斗と人間同士の漏斗（測定器。実行全体）', '');
  L.push('- 延べTick：その段の条件を満たした組の延べティック（異種は山の民の側から、人間同士は id の小さい側から1回）。組：その段に一度でも入った異なる組。段の条件は既存の伴侶形成・懐胎の条件の順（距離内＝伴侶形成の距離 0.085k の内で影響圏の内）。', '');
  head('シード', '個体の段（原型〜登り終え）');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const ign = Object.fromEntries(Object.entries(pick(c, 'ign:')).filter(([k]) => /^(原型|人型|意識)/.test(k)));
    row(r.result.seed, kv(ign));
  }
  L.push('');
  const stages = ['距離内', '覚えた主', '覚えた場所で触れた海の民', '双方無伴侶', '異性', '双方子を持てる年齢', '冷却なし', '元人間でない', '体の余裕（食料値）', '蓄積', '蓄積:年齢前', '伴侶成立', '伴侶成立:年齢前', '伴侶の組', '伴侶:そばにいる', '伴侶:母が子を持てる年齢', '伴侶:双方子を持てる年齢', '伴侶:拠点', '懐胎'];
  head('シード', '経路', ...stages.map((s) => `${s} 延べTick/組`));
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const sp = r.result.stage1.funnel?.stagePairs ?? {};
    for (const [label, pre] of [['異種：意識直後', 'ign:意識直後'], ['異種：越境・残留', 'ign:越境・残留'], ['異種：その他（越境中でも意識直後でもない）', 'ign:その他の異種'], ['人間同士', 'hum']]) {
      row(r.result.seed, label, ...stages.map((s) => (sp[`${pre}:${s}`] === undefined && c[`${pre}:${s}:延べTick`] === undefined ? '-' : `${f(c[`${pre}:${s}:延べTick`] ?? 0, 0)}/${sp[`${pre}:${s}`] ?? 0}`)));
    }
  }
  L.push('', '- 意識直後の経路の段（4f239f0 から定義を変えた）：距離内 → 覚えた主（主を覚えた山の民は主との組だけが先へ進む。主でない海の民との距離内は「覚えた主でない海の民と距離内Tick」）／覚えた場所で触れた海の民 → 双方無伴侶 → 異性 → 冷却なし → 元人間でない → 蓄積。年齢は蓄積の条件から外したので、「双方子を持てる年齢」は蓄積した組のうち双方が子を持てる年齢だったもの、「蓄積:年齢前」はそうでなかったもの。4f239f0 の意識直後の行の「双方子を持てる年齢」「冷却なし」「元人間でない」「蓄積」とは比べられない（4f239f0 では年齢が冷却より前の条件）。越境・残留・その他の行と人間同士の行の定義は変えていない。', '');
  L.push('', '- 異種の伴侶形成の蓄積は、既存の条件で「意識を得たばかりで登る前の山の民」との組だけに進む（越境・残留の組は越境の値だけが動く。d0b0f1e の性質定義による設計）。「その他」は影響圏内の異種の組のうち、残留同士でも潮間帯の残留でも意識直後でもない組。', '');
  head('シード', '年齢で落ちた（異種、延べTick）', '距離内だが影響圏外（延べTick）', '拠点（異種）', '拠点（人間同士）', '懐胎が進まない（食料・子の飢え、延べTick）', '出産時の食料（人間同士）', 'お産の結末', '混血出生', '人間同士の出生', 'その他');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const age = Object.fromEntries(Object.entries(pick(c, 'ign:')).filter(([k]) => k.includes(':年齢で落ちた:')));
    const out = Object.fromEntries(Object.entries(c).filter(([k]) => k.includes('距離内だが影響圏外')));
    row(r.result.seed, kv(age, 0), kv(out, 0), `整った ${g(c, 'ign:意識直後:拠点が整った')}／不足で延びた ${g(c, 'ign:意識直後:拠点不足で懐胎が延びた')}`, `整った ${g(c, 'hum:拠点が整った')}／不足で延びた ${g(c, 'hum:拠点不足で懐胎が延びた')}`, `異種 ${g(c, 'ign:意識直後:食料・子の飢えで懐胎が進まないTick')}／人間 ${g(c, 'hum:食料・子の飢えで懐胎が進まないTick')}`, `払えた ${g(c, 'hum:出産時の食料を払えた')}／足りなかった ${g(c, 'hum:出産時の食料が足りなかった（出産は進む）')}／量 ${f(g(c, 'hum:出産時の食料支払い'))}`, kv(pick(c, 'hum:お産:'), 0), g(c, 'ign:混血出生'), g(c, 'hum:出生'), g(c, 'ign:その他の組の出生'));
  }
  L.push('');
  head('シード', '異種（意識直後）の蓄積の最大の分布', '人間同士の蓄積の最大の分布', '意識の主（海の民）を覚えた山の民が佇む間に主へ最も近づいた実際の距離 m（人数/10%/中央/90%。4f239f0 は世界の最寄りの無伴侶の海の民との距離で、定義が違う）', '伴侶の蓄積の押し出し・摩擦で解消');
  for (const r of withR) {
    const fu = r.result.stage1.funnel;
    if (!fu) continue;
    const bins = (edges, xs) => xs.map((n, i) => `${i === 0 ? `<${edges[0]}` : i === edges.length ? `≥${edges[edges.length - 1]}` : `${edges[i - 1]}〜${edges[i]}`}: ${n}`).join('、');
    row(r.result.seed, bins(fu.bondEdgesCross, fu.bondCross), bins(fu.bondEdgesHuman, fu.bondHuman), `${fu.lingerMin.n}/${f(fu.lingerMin.p10, 0)}/${f(fu.lingerMin.p50, 0)}/${f(fu.lingerMin.p90, 0)}`, kv(pick(r.result.stage1.causal, 'mate:'), 0));
  }
  L.push('', '- 異種の伴侶成立は蓄積20、人間同士は14（HUMAN_BOND_THRESHOLD）。蓄積は相手ごとに4件まで、会わない相手の分は約1000 Tick で 1/e に薄れる（MateBonds）。', '');

  L.push('## 結ばれた異種の組の行き先・採食の往復・意識の主の死（測定のみ）', '');
  for (const r of withR) {
    const b = r.result.stage1.bonded;
    if (!b) continue;
    const c = r.result.stage1.causal;
    head('シード', '結ばれた組', '成立時に双方が子を持てる年齢', '懐胎した組', '出生した組', '組ごとの結末', '懐胎したのに出生しなかった理由');
    row(r.result.seed, b.pairs, b.fertileAtStart, b.conceived, b.born, kv(b.ends, 0), kv(b.conceivedNotBorn, 0));
    L.push('');
    head('シード', '片方が亡くなった組：種族・死因・cycleState・食料値・体力・採食の往復中・懐胎中・成立からのTick');
    for (const d of b.deaths) row(r.result.seed, `${d.species}・${d.cause}・${d.cycleState}・${f(d.satiety, 1)}・${f(d.energy, 1)}・${d.foraging ? '往復中' : '-'}・${d.gestating ? '懐胎中' : '-'}・${d.afterBond}`);
    if (b.deaths.length === 0) row(r.result.seed, 'なし');
    L.push('');
    const fo = pick(c, 'forage:');
    head('シード', '食べに出た（回/異なる個体）', '食べられる深さに着いた', '食料値が食欲の線まで戻った', '結ばれた場所か拠点へ戻った', '戻れなかった（理由別）', '実行終了時に往復の途中', '往路Tick計/海にいたTick計/往復Tick計', '懐胎中に食べに出た/往復中の懐胎Tick');
    row(r.result.seed, `${g(fo, '食べに出た')}/${b.foragers}`, g(fo, '食べられる深さに着いた'), g(fo, '食料値が食欲の線まで戻った'), g(fo, '結ばれた場所か拠点へ戻った'), kv(pick(c, 'forage:戻れなかった:'), 0), b.foragingAtEnd, `${g(fo, '往路Tick')}/${g(fo, '海にいたTick')}/${g(fo, '往復Tick')}`, `${g(fo, '懐胎中に食べに出た')}/${g(fo, '採食の往復中Tick:本人が懐胎中')}`);
    row(r.result.seed, `往復中の故郷での体力回復：${g(fo, '往復中の体力回復Tick')} Tick・${f(g(fo, '往復中の体力回復量'), 2)}`);
    L.push('');
    const hr = pick(c, 'homeRest:');
    head('シード', '種族・伴侶', '故郷の帯にいたTick（代謝の対象）', '故郷の帯にいたTick（代謝の対象外）', '回復を受けたTick', '回復量', '上限（100）で切り捨てた量');
    for (const sp of ['abyssal', 'highlander']) for (const pt of ['伴侶あり', '伴侶なし']) {
      const w = `${sp}:${pt}`;
      row(r.result.seed, w, g(hr, `故郷の帯にいたTick:${w}`), g(hr, `故郷の帯にいたTick:${w}:代謝の対象外`), g(hr, `回復を受けたTick:${w}`), f(g(hr, `回復量:${w}`), 2), f(g(hr, `上限で切り捨てた量:${w}`), 2));
    }
    L.push('');
    head('シード', '判断の中で体力が増えたTick（帯の外/帯の内）', '旧台本の分岐に入ったTick（場所別）');
    row(r.result.seed, `${g(hr, '判断の中で体力が増えたTick:帯の外')}/${g(hr, '判断の中で体力が増えたTick:帯の内')}`, kv(pick(c, 'homeRest:旧台本の分岐に入ったTick:'), 0));
    L.push('');
    if (b.snaps) {
      const hm = pick(c, 'home:');
      head('シード', '海の民（伴侶なし）が帰ろうとした（理由別）', '旧判定（canReturnHome）', '既に残留と記録されていた/既に食料帯にいた', '食料帯に着いた', '着くまでのTick計', '着いて食べられた/食べた量', '潮が満ちるまでに届かなかった（うち塩で遅い）', '残留と記録された後に着いた', '実行終了時：帰る途中/着いて線まで戻る前');
      row(r.result.seed, kv(pick(c, 'home:帰ろうとした:'), 0), kv(pick(c, 'home:旧判定で'), 0), `${g(hm, '帰ろうとした:既に残留と記録されていた')}/${g(hm, '帰ろうとした:既に食料帯にいた')}`, g(hm, '食料帯に着いた'), g(hm, '着くまでのTick'), `${g(hm, '着いて食べられた')}/${f(g(hm, '着いて食べた量'), 2)}`, `${g(hm, '潮が満ちるまでに届かなかった（残留と記録）')}（${g(hm, '潮が満ちるまでに届かなかった:塩で歩みが遅い')}）`, g(hm, '残留と記録された後に着いた'), `${b.homewardAtEnd.enRoute}/${b.homewardAtEnd.arrivedNotSated}`);
      L.push('');
      head('シード', '届かなかった（理由別：途中の死は死因別）', '着いた後の結末', '帰る途中Tick（計）');
      row(r.result.seed, kv(pick(c, 'home:届かなかった:'), 0), kv(pick(c, 'home:着いた後'), 0), kv(pick(c, 'home:帰る途中Tick'), 0));
      L.push('');
      head('シード', '越境（伴侶なし・反抗者でない海の民）', '潮間帯にいたTick（区分別）');
      row(r.result.seed, kv(pick(c, 'exc:'), 0), kv(pick(c, 'exc:潮間帯にいたTick:'), 0));
      L.push('');
      head('シード', 'W の局所的な偏り（wbias:。Tick は受け手ごと）');
      row(r.result.seed, kv(pick(c, 'wbias:'), 2));
      L.push('');
      const fc = r.result.stage1.funnel;
      if (fc.contacts) {
        const ed = fc.contactEdges;
        const lab = ['<' + ed[0], ...ed.slice(0, -1).map((e, i) => `${e}〜${ed[i + 1] - 1}`), '≥' + ed[ed.length - 1]].join('/');
        head('シード', '影響圏内の組（id の小さい側の影響圏）', '延べTick', '異なる組', `組ごとの延べTickの分布（${lab}）`, `組ごとの最長の連続Tickの分布（${lab}）`, '延べの最大', '連続の最大');
        for (const [cat, o] of Object.entries(fc.contacts).sort()) row(r.result.seed, cat, o.ticks, o.pairs, o.totalBins.join('/'), o.runBins.join('/'), o.maxTotal, o.maxRun);
        L.push('');
      }
      head('シード', '帰還の区分の定義の確認（retdef:。開始時の区分→着いた時・亡くなった時の区分）');
      row(r.result.seed, kv(pick(c, 'retdef:'), 0));
      L.push('');
      head('シード', '潮珀の吐き出し・浮上（amber:。距離は正規化座標）', '学んだ対策 shed_at_tide（shed:。出発時の値は計）', '伴侶のいる反抗者の行き先（rebel:、Tick）');
      row(r.result.seed, kv(pick(c, 'amber:'), 4), kv(pick(c, 'shed:'), 1), kv(pick(c, 'rebel:'), 0));
      L.push('');
      head('シード', '帰還・採食（区分：反抗者／通常・伴侶あり／なし。試みは理由別、途中の死は場所・死因別）');
      const rt = pick(c, 'ret:');
      for (const cls of [...new Set(Object.keys(rt).map((k) => k.split(':')[0]))].sort()) row(r.result.seed, `${cls}：${kv(pick(rt, `${cls}:`), 0)}`);
      L.push('');
      head('シード', '時点', '件', '食料値 10%/中央/90%', '体力 10%/中央/90%', '自分の食料帯までの距離m 10%/中央/90%');
      const q3 = (v, d) => (v ? v.map((x) => f(x, d)).join('/') : 'n/a');
      for (const [k, s] of Object.entries(b.snaps)) row(r.result.seed, k, s.n, q3(s.sat, 1), q3(s.en, 1), q3(s.dist, 0));
      L.push('');
    }
    const m = b.masterDeaths;
    head('シード', '亡くなった意識の主（うち山の民がまだ佇んでいた/既に伴侶）', '死因', 'cycleState', '食料値 平均（15未満の数）', '体力 平均', '年齢比 平均', '濁り 平均', '主になってからのTick 中央', '佇み中の主の死：死因／cycleState');
    row(r.result.seed, `${m.n}（${m.lingering}/${m.bonded}）`, kv(m.cause, 0), kv(m.cycleState, 0), `${f(m.satietyMean, 1)}（${m.satietyLow}）`, f(m.energyMean, 1), f(m.ageMean), f(m.noiseMean, 1), m.sinceMasterMedian ?? 'n/a', kv(m.lingeringCause, 0));
    L.push('');
  }
  L.push('- 故郷での体力回復（今回）：既存の +0.18 を、本人が実際に故郷の帯（海の民は SEA_FEED_Y 以上、山の民は稜線 RIDGE_Y 未満。NativeMetabolism.naturalFoodAtHand）にいる Tick だけ受ける。対象は既存の身体の代謝の対象（海・山の民で genesis が climbed。原型・人型・意識直後の山の民は対象外）。「故郷の帯の外で回復した Tick」は回復がこの1か所だけなので構成上 0。確認として、判断（台本の分岐を含む）の中で体力が毎 Tick の減り 0.10 より多く戻った Tick を帯の内外で数える（判断の外の既存の回復、例：集い・治療・羊歯は対象外）。「旧台本の分岐に入った Tick」は、これまで回復を与えていた分岐に入った時の場所（測定のみ。今は回復しない）。上限の切り捨ては 100 までの分のみで、その後の body.energyCap の切り捨ては数えない。', '');
  L.push('- 死因は測定器の分け方（海・山の民の終わりの条件の順）：濁り（沈殿、海の民の濁り98以上）・霧化・寿命・傷（20 Tick 以内の傷・脅威）・飢え（体力が尽き、食料値15未満）・体力が尽きた（食料値15以上）。結末「伴侶でなくなった」は死・出生以外で伴侶の記録が外れたもの。', '');

  L.push('## 需要の記憶：接触経路（第1段階の追加修正 2章）', '');
  head('シード', '作成・更新（接触経路別）', '伝えなかった・欠けた（理由別）', '重複更新/重複を抑えた/押し出し', '失効（理由別）', '仕事・売上・交換への接続（全体）', '接続（記憶の出どころ別）', '記憶の相手と一致');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const d = pick(c, 'demand:');
    const made = Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith('接触:') || k === '受けた依頼' || k === '見た不足'));
    const links = Object.fromEntries(Object.entries(d).filter(([k]) => /^記憶が.+につながった$/.test(k)));
    const linkBySrc = Object.fromEntries(Object.entries(d).filter(([k]) => /^記憶が.+につながった:/.test(k)));
    const match = Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith('記憶の相手')));
    row(r.result.seed, kv(made, 0), kv(pick(c, 'demand:伝達:'), 0), `${g(c, 'demand:重複更新')}/${g(c, 'demand:重複を抑えた')}/${g(c, 'demand:器からあふれて押し出し')}`, kv(pick(c, 'demand:失効:'), 0), kv(links, 0), kv(linkBySrc, 0), kv(match, 0));
  }
  L.push('', '- 接触経路：会話＝言葉の通じた発話の聞き手へ、話し手のいちばん新しい自分の不足1件（量は聞き取れた割合で欠ける）。市で居合わせた＝買いに来て売り手がいなかった時、売り買いの届く範囲（300m）に居た人（索引の順で3人まで）。買い付け＝原料の買い付けの先で買えなかった時、そこに居た人（120m・3人まで）。言葉の理解が0.3未満なら伝わらない。尋ねた本人に塩貨も手放せる物もなければ伝えない。仕事場で居合わせる経路は置いていない（未接続）。', '');
  head('シード', '原料の買い付け（原料別：知る持ち主なし・接触・成功・諦めなど）');
  for (const r of withR) row(r.result.seed, kv(pick(r.result.stage1.causal, 'supply:'), 0));
  L.push('');

  L.push('## 海・山の民と人間の仕事の計上（第1段階の追加修正 3章）', '');
  head('シード', '種族別（職へ向かったTick・到着して働いたTick・昼に生理で戻ったTick（越境・残留を分ける））', '目的地への移動（押す力が止まったが60mの外/着いている、延べTick）', '仕事場にいるものとして数えた件数');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    row(r.result.seed, kv(pick(c, 'nwork:'), 0), kv(pick(c, 'move:'), 0), '0（atWorkNow・workShare の種族の例外を外した）');
  }
  L.push('', '- 到着して働いたTick は HumanBehavior.markWork（仕事場に着いて働いた）を通ったティック。人間も同じ欄に入る。目的地への移動の欄は全ての目的地（生理の台本の行き先を含む）への延べで、仕事場に限らない。', '');

  L.push('## 自給の分解（第1段階の追加修正 4章）', '');
  head('シード', '結末', '件', '出発時の距離m（計）', '着いた/着かなかった', '移動Tick（計）', '採集Tick（計）', '一歩が呼ばれなかったTick', '目標量（計）', '得た量（計）', '場所の出どころ');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    const ends = new Set(Object.keys(c).filter((k) => k.startsWith('self:分解:')).map((k) => k.split(':')[2]));
    for (const e of [...ends].sort()) {
      const p = `self:分解:${e}:`;
      row(r.result.seed, e, g(c, `${p}件`), f(g(c, `${p}出発時の距離m`), 0), `${g(c, `${p}着いた`)}/${g(c, `${p}着かなかった`)}`, g(c, `${p}移動Tick`), g(c, `${p}採集Tick`), g(c, `${p}一歩が呼ばれなかったTick`), f(g(c, `${p}目標量`)), f(g(c, `${p}得た量`)), kv(pick(c, `${p}出どころ:`), 0));
    }
  }
  L.push('');
  head('シード', '採集Tick の限り（潮・霧・運べる重さ・枯渇）', '移動（着いた後に範囲外/80mの外だが押す力の止まる距離の内で採った）', '食料職の巡り/仕事で食料を得られなかった巡り', '食料職の自給分/余り');
  for (const r of withR) {
    const c = r.result.stage1.causal;
    row(r.result.seed, kv(pick(c, 'self:採集Tick:'), 0), kv(pick(c, 'self:移動:'), 0), `${g(c, 'self:食料職の巡り')}/${g(c, 'self:食料職が仕事で食料を得られなかった巡り')}`, `${f(g(c, 'self:食料職の自給分'))}/${f(g(c, 'self:食料職の余り'))}`);
  }
  L.push('', '- 一巡りの上限は TRIP_TICKS＝20 Tick、着いてから採れるのは GATHER_TICKS＝10 Tick まで。「着いた後に範囲外」は着いた後、目的地の周りの行き過ぎで到着範囲の外にいたティック。', '');
}

/** 第1段階（docs/human-emergence-causal-repair-spec-2026-12-14.md）：W・所有・仕事の因果の生の値 */
function sectionStage1(rs) {
  const withS = rs.filter((r) => r.result.stage1);
  if (withS.length === 0) return;
  const kv = (o) => Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([a, b]) => `${a} ${typeof b === 'number' ? f(b) : b}`).join('、') || '0';
  const pick = (o, pre) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => k.startsWith(pre)).map(([k, v]) => [k.slice(pre.length), v]));
  L.push('### 第1段階：所有と仕事の因果（測定器の件数。実行全体）', '');
  L.push('- stock：持ち主のいる在庫どうしの売り買いと、持ち主なく失われた量・受け手のない支払い・利子なしの件数。work：仕事の結末（原料不足で停止・払えず・客なし・交換相手なしなど）。demand：需要の記憶の出どころ。mate：伴侶の蓄積の押し出しと摩擦による解消。', '');
  head('シード', '条件', 'stock', 'work', 'demand', 'mate', '倉庫に残った欄', '手元の在庫の合計', '需要の記憶 持つ人/件数');
  for (const r of withS) {
    const x = r.result.stage1;
    row(r.result.seed, r.result.cond, kv(pick(x.causal, 'stock:')), kv(pick(x.causal, 'work:')), kv(pick(x.causal, 'demand:')), kv(pick(x.causal, 'mate:')), x.warehouseLeft, kv(x.stockHeld), `${x.demandNotes.holders}/${x.demandNotes.notes}`);
  }
  L.push('');
  L.push('### 第1段階：W の分布・伴侶・引力と斥力（終了時）', '');
  head('シード', '条件', '人間の W 平均（w1/w2/w3/w4）', 'W の標準偏差', '負/正の人数（軸ごと）', '伴侶の組', '伴侶の軸ごとの差（w1/w2/w3/w4）', '伴侶の旧近似率S', '伴侶の引力/斥力', '伴侶の|W4|', '接触記憶の組', '引力も斥力も0.3以上', '引力だけ0.3以上', '斥力だけ0.3以上', '接触記憶の旧近似率S');
  for (const r of withS) {
    const x = r.result.stage1;
    const w = x.wStats;
    const p = x.partners;
    const c = x.contactForces;
    row(r.result.seed, r.result.cond, w.map((a) => f(a.mean, 3)).join('/'), w.map((a) => f(a.sd, 3)).join('/'), w.map((a) => `${a.neg}/${a.pos}`).join('、'), p.pairs, p.axisDiff.map((v) => f(v, 3)).join('/'), f(p.s, 3), `${f(p.pull, 3)}/${f(p.push, 3)}`, f(p.w4, 3), c.pairs, c.bothHigh, c.pullOnly, c.pushOnly, f(c.sMean, 3));
  }
  L.push('');
  L.push('- 本人が知り得ない全体状態を判断へ使う経路（第1段階で外したもの）：職の需要の世界の空腹率・平均富・平均濁り・同職者数・世界倉庫・施設の有無、鉱脈の一覧からの採掘先、近似率 S（行動の約25か所）、集団平均 W（共同体・組織の加入と熱量・改宗）、建築の大工の全員招集、三次産業（酒場・語り・傭兵）の全員への効果、静寂期の門6か所。', '');
  L.push('- 残っている経路（第2・3段階の対象。件数は数えていない）：組織の類型・長の適性（集団の W の平均と広がり）、領域の関係値・火種、統治と税、裁きの受け入れの領域統計（rel）、市と祭りの参加者の選び方、免許、方針ボット、概念・信念の世界の比較、商人の交換で得る食料（相手の手元ではなく自然から）。', '');
}

/** 第1段階の追加指示（docs/human-emergence-stage1-fix-spec-2026-12-14.md）の値 */
function sectionStage1Fix(rs) {
  const withF = rs.filter((r) => r.result.stage1?.fix);
  if (withF.length === 0) return;
  const kv = (o) => Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([a, b]) => `${a} ${typeof b === 'number' ? f(b) : b}`).join('、') || '0';
  const pick = (o, pre) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => k.startsWith(pre)).map(([k, v]) => [k.slice(pre.length), v]));
  L.push('### 第1段階の追加指示：原料の流れと保存則（実行全体）', '');
  L.push('- 持ち手の在庫＝全員の手元（larder）＋掘って運んでいる潮珀。説明のつかない増減＝終わり−始め−生産＋消費＋亡くなった人の手元。正なら流れに数えていない入り（依頼の採取・獲物の素材など）、負なら数えていない出。', '');
  L.push('- 自給と仕事の一巡りの修正（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 4章）以降：亡くなった人の物は相続・住まいへの残留で追う。「住まいに残った（終わり）」は終了時に場所に残っている量、「残った物の劣化」は場所で朽ちた量。説明のつかない増減＝終わり（手元）＋住まいに残った（終わり）−始め−生産＋消費＋亡くなった人の手元＋残った物の劣化。売買の量には物々交換で渡った量を含む。', '');
  head('シード', '原料', '始め', '生産', '消費', '売買の量', '売買の塩貨', '鋳た塩貨', '亡くなった人の手元', '終わり（手元）', '住まいに残った（終わり）', '残った物の劣化', '説明のつかない増減', '持ち手の数', '最多の持ち手の割合');
  for (const r of withF) {
    for (const [k, x] of Object.entries(r.result.stage1.fix.rawFlows)) row(r.result.seed, k, f(x.start), f(x.produced), f(x.consumed), f(x.sold), f(x.tradedCoin), f(x.mintedCoin), f(x.discarded), f(x.end), x.atPlaces === undefined ? 'n/a' : f(x.atPlaces), x.decayed === undefined ? 'n/a' : f(x.decayed), f(x.unexplained), x.holders, f(x.topShare, 3));
  }
  L.push('');
  L.push('### 第1段階の追加指示：原料の買い付け・仕事・保存・商人・需要の記憶（測定器の件数）', '');
  head('シード', '買い付け（原料:結末）', '仕事の結末', '保存の同意・断り・手間賃・未払い', '需要の記憶（出どころ・重複・押し出し・つながり）', '器いっぱいの人', '買い付けを望む人', '原料待ちで止まった人', '終了時の人間の職');
  for (const r of withF) {
    const x = r.result.stage1;
    const fx = x.fix;
    row(r.result.seed, kv(pick(x.causal, 'supply:')), kv(pick(x.causal, 'work:')), kv(pick(x.causal, 'preserve:')), kv(pick(x.causal, 'demand:')), fx.demandAtCap, fx.supplyWanting, fx.waitingWork, kv(fx.jobsEnd));
  }
  L.push('');
  L.push('### 第1段階の追加指示：W の動き・生まれと死・言葉と領域ごと', '');
  const wd = (d) => d.w.map((a) => `${f(a.mean, 3)}±${f(a.sd, 3)}`).join(' / ');
  head('シード', '接触で寄った/離れた（回）', '寄った量/離れた量', '生まれた人間（人数、w1〜w4 平均±SD）', '亡くなった人間（人数、w1〜w4 平均±SD）');
  for (const r of withF) {
    const c = r.result.stage1.causal;
    const fx = r.result.stage1.fix;
    row(r.result.seed, `${f(c['w:接触で寄った'] ?? 0)}/${f(c['w:接触で離れた'] ?? 0)}`, `${f(c['w:寄った量'] ?? 0, 3)}/${f(c['w:離れた量'] ?? 0, 3)}`, `${fx.births.n}：${wd(fx.births)}`, `${fx.deaths.n}：${wd(fx.deaths)}`);
  }
  L.push('');
  head('シード', '分け方', '組', '人数', 'W 平均（w1/w2/w3/w4）');
  for (const r of withF) {
    const fx = r.result.stage1.fix;
    for (const [label, g] of [['言葉', fx.wByTongue], ['領域', fx.wByTerritory]]) for (const [k, v] of Object.entries(g)) row(r.result.seed, label, k, v.n, v.mean.map((x) => f(x, 3)).join('/'));
  }
  L.push('');
  L.push('- 近似率 S が残っている経路（判断には使わない）：接触記憶の s（観測）、方針ボットの観測（PlayerCharacters の信頼の様子・S 平均）、測定（runOne の伴侶・接触記憶の旧近似率）。関係値 relationTo・relationToward は 重み×強さ×話し手への信頼 に変えた。', '');
  L.push('- 仕事場の記録を持たない人間以外の働き手（海・山の民）は、これまでどおり仕事場にいるものとして数えた（atWorkNow）。', '');
}

/** 2026-12-14 修正指示の値（仲介・裁き・免許・概念・技能別の実収穫・民兵） */
function sectionFix(rs) {
  const kv = (o) => Object.entries(o ?? {}).map(([a, b]) => `${a} ${typeof b === 'number' ? f(b) : b}`).join('、') || '0';
  L.push('### 仲介を経た信念と検証（修正指示 1章）', '');
  head('シード', '条件', '仲介を経て持った説（経路別）', '仲介者を接触記憶へ入れた', '検証まで進んだ仲介の説', '検証時に仲介者の接触記憶 あり/なし', '話し手の信頼 上/下', '仲介者の信頼 上/下', '接触記憶になし 話し手/仲介者', '会話の仲介', '売買の仲介');
  for (const r of rs) {
    const t = r.result.trust;
    row(r.result.seed, r.result.cond, kv(t.mediatedHeard), t.mediatorContactNoted ?? 'n/a', t.mediatedVerified ?? 'n/a', `${t.mediatorContactAtCheck ?? 'n/a'}/${t.mediatorNoContactAtCheck ?? 'n/a'}`, `${t.speakerUp}/${t.speakerDown}`, `${t.mediatorUp}/${t.mediatorDown}`, `${t.speakerNoContact ?? 'n/a'}/${t.mediatorNoContact ?? 'n/a'}`, r.result.mediatedTalk, r.result.mediatedTrade);
  }
  L.push('');
  L.push('- 仲介で届いた情報の行き先（話題:結末）。held＝新しい説として持った、known＝既に持つ説の裏付け、evicted＝三つ目の説として比べられ残らなかった、out_of_scope＝信念の対象外の話題（記憶だけに入る）、already＝同じかより正確に既に知っていた（信念の対象外の話題）、garbled＝仲介しても聞き取れなかった。', '');
  head('シード', '条件', '仲介で届いた情報の行き先');
  for (const r of rs) row(r.result.seed, r.result.cond, r.result.trust.mediatedOutcome ? kv(r.result.trust.mediatedOutcome) : 'n/a（この版では取っていない）');
  L.push('');
  head('シード', '条件', '聞いて持った説（話題別）', '行動に使った', '検証した', '検証へ進まずに手放した（話題:理由[:行動後]）');
  for (const r of rs) {
    const t = r.result.trust;
    row(r.result.seed, r.result.cond, kv(t.heardByTopic), kv(t.actedByTopic), kv(t.verifiedByTopic), kv(t.unverified));
  }
  L.push('');

  L.push('### 裁きの目撃者と第三者予期（修正指示 2章）', '');
  L.push('- 裁き手の選定は領域ごとの見直し1回につき1回（その見直しで裁かれる当事者が何人いても1人の裁き手）。「裁き」は当事者ごとの件数、「予期で選んだ」「W で選んだ」「続投」「交代」は見直し単位の件数なので、両者は一致しない。', '');
  head('シード', '条件', '裁き', '目撃者のいた裁き', '目撃者の延べ', '予期で選んだ', 'W で選んだ', 'W へ戻した理由', '第三者予期を含む選定', '同じ担い手の続投', '担い手の交代', '異なる裁き手', '最多の回数', '2回以上の裁き手');
  for (const r of rs) {
    const e = r.result.expectation;
    const j = r.result.judges ?? {};
    row(r.result.seed, r.result.cond, r.result.trials, e.trialsWitnessed ?? 'n/a', e.trialWitnesses ?? 'n/a', kv(e.pickedByExpectation), kv(e.pickedByW), kv(e.judgeFallback), e.judgeByThirdParty ?? 'n/a', e.judgeSame ?? 'n/a', e.judgeChanged ?? 'n/a', j.distinct ?? 'n/a', j.maxTimes ?? 'n/a', j.repeated ?? 'n/a');
  }
  L.push('');

  L.push('### 免許の段階（修正指示 3章。組織の見直しごとの延べ）', '');
  head('シード', '条件', '見直し', '組織（種類別の延べ）', '長のいる組織', '職人のいる組織', '領域を持つ潮汐ギルド', 'guildCrafts', '長なし', 'w3 満たした/満たさず', '組織外の職人がいた', '組織外の職人の延べ', '払った', '無免許', '持ち合わせなし', '予期を持っていた延べ', '予期で守った/守らなかった');
  for (const r of rs) {
    const l = r.result.license;
    const e = r.result.expectation;
    if (!l) continue;
    row(r.result.seed, r.result.cond, l.reviews, kv(l.orgsByKind), l.orgsWithLeader, l.orgsWithCrafter, l.guildsWithTerritory, l.entered, l.noLeader, `${l.w3Met}/${l.w3Unmet}`, l.withTargets, l.outsideCrafters, l.paid, l.unlicensed, l.noMoney, l.withExpectation, `${e.licenseFlippedComply}/${e.licenseFlippedDefy}`);
  }
  L.push('');
  head('シード', '条件', '見た組織', '消えた組織', '持続の中央値Tick', '潮汐ギルド 見た/持続の中央値', '長の交代', '閉じた在任', '在任の中央値Tick');
  for (const r of rs) {
    const o = r.result.orgLife;
    if (!o) continue;
    row(r.result.seed, r.result.cond, o.seen, o.gone, f(o.spanMedian), `${o.guildSeen}/${f(o.guildSpanMedian)}`, o.leaderChanges, o.tenures, f(o.tenureMedian));
  }
  L.push('');

  L.push('### 概念の利用者・担い手・世代越え（修正指示 4章）', '');
  L.push('- この節は概念ごとの定義。「概念ごとのラベル前」は、その概念自身が名を得る前の反復。「概念ごとの世代越え」は、その概念が最初に使われてから基準の窓のうちに見た最大の世代より後の世代による反復。', '- 上の「創発測定器（制度別）」の concept の行は制度全体の定義で、ラベル前は「どれか一つの概念が最初に名を得たTickより前」、世代越えは「概念の制度全体の最初の窓の世代より後」。反復の合計は一致するが、ラベル前と世代越えは別の値になる。', '');
  head('シード', '条件', '使われた概念', '反復', '利用者のいた概念', '担い手のいた概念', '個体不明の反復', '概念ごとのラベル前の反復', '概念ごとの世代越えの反復', '概念ごとの世代越えのあった概念', '経路別の反復', '未接続の経路', '終了時に担い手のいる実体');
  for (const r of rs) {
    const c = r.result.concepts;
    if (!c) continue;
    const t = c.totals;
    row(r.result.seed, r.result.cond, t.concepts, t.repeats, t.withUsers, t.withCarriers, t.unknown, t.beforeLabel, t.afterGen, t.crossGen, kv(c.routes), kv(c.unlinked), c.keepersAtEnd);
  }
  L.push('');
  head('シード', '条件', '概念id', '名', '反復', '異なる利用者', '異なる担い手', '個体不明', '概念ごとのラベル前', '持続Tick', '概念ごとの世代越え');
  for (const r of rs) for (const c of r.result.concepts?.top ?? []) row(r.result.seed, r.result.cond, c.id, c.named ? 'あり' : 'なし', c.repeats, c.users, c.carriers, c.unknown, c.beforeLabel, c.span, c.afterGen);
  L.push('');
  L.push('- 民兵：個体の担い手は置かない（招集した領域・組織は別欄）。招集は領域の戦の時だけで、組織による招集の経路はない。', '');
  head('シード', '条件', '招集された延べ', '招集した領域', '招集した組織');
  for (const r of rs) row(r.result.seed, r.result.cond, r.result.militiaDrafted, r.result.militiaUnits?.territories ?? 'n/a', r.result.militiaUnits?.orgs ?? 'n/a');
  L.push('');

  L.push('### 技能別の実収穫（修正指示 5章。実行全体のカウンタ。終了時の生存者の要約とは別）', '');
  L.push('- 倍率の分布は 0.6〜1.5 を 0.1 刻みの9区分（最後の区分は 1.5 を含む）。仕事選びで 1 から離れた倍率が読まれた回数。', '');
  head('シード', '条件', '技能', '試行', '成功率', '食料計', '塩貨計', '素材計', '時間の分かった巡/平均Tick', '被害', '未払い等', '倍率の延べ', '倍率の中央区分', '分布', '下限', '上限', '職を離れた');
  for (const r of rs) {
    for (const [k, x] of Object.entries(r.result.returns.bySkill ?? {})) {
      let acc = 0;
      let mid = 'n/a';
      for (let i = 0; i < x.factorHist.length; i++) {
        acc += x.factorHist[i];
        if (mid === 'n/a' && x.factorN > 0 && acc * 2 >= x.factorN) mid = `${(0.6 + i * 0.1).toFixed(1)}〜${(0.7 + i * 0.1).toFixed(1)}`;
      }
      row(r.result.seed, r.result.cond, k, x.tries, x.tries ? f(x.ok / x.tries, 3) : 'n/a', f(x.food, 1), f(x.coin, 1), f(x.mat, 1), `${x.timedRounds}/${x.timedRounds ? f(x.ticks / x.timedRounds, 1) : 'n/a'}`, x.harm, x.miss, x.factorN, mid, x.factorHist.join('/'), x.atMin, x.atMax, x.leftJob);
    }
  }
  L.push('');
}

/** 4シードの中央値・最小・最大（条件ごと） */
function sectionAblationSummary(rs) {
  if (rs.length === 0) return;
  const pick = {
    人間: (d) => d.pop.human, 山の民: (d) => d.pop.highlander, 海の民: (d) => d.pop.abyssal, 人間の最多: (d) => d.maxHumanPop, 世界の終わり: (d) => d.endings,
    施設: (d) => d.venues, 住まい: (d) => d.dwellings, 概念の試み: (d) => d.conceptsTried, 概念の命名: (d) => d.conceptsNamed, 協定: (d) => d.pactsFormed,
    通訳: (d) => d.interpreters, 会話の仲介: (d) => d.mediatedTalk, 売買の仲介: (d) => d.mediatedTrade, 裁き: (d) => d.trials, 免許の払い: (d) => d.license?.paid, 無免許: (d) => d.unlicensed,
    概念の反復: (d) => d.concepts?.totals.repeats, 仕事の一巡り: (d) => d.returns.rounds, 倍率で職が変わった: (d) => d.returns.choiceChanged,
    話し手の信頼の上下: (d) => d.trust.speakerUp + d.trust.speakerDown, 仲介者の信頼の上下: (d) => d.trust.mediatorUp + d.trust.mediatorDown,
    予期の形成: (d) => d.expectation.formed, 裁き手を予期で: (d) => d.expectation.pickedByExpectation?.trial ?? 0, 裁きの目撃者: (d) => d.expectation.trialWitnesses,
  };
  L.push(`### 条件別の${seeds.length}シードの中央値・最小・最大`, '');
  head('値', ...CONDS.map(([, l]) => l));
  const stat = (xs) => {
    const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
    if (!v.length) return 'n/a';
    const med = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    return `${f(med, 1)}（${f(v[0], 1)}〜${f(v[v.length - 1], 1)}）`;
  };
  for (const [name, fn] of Object.entries(pick)) row(name, ...CONDS.map(([c]) => stat(rs.filter((r) => r.result.cond === c).map((r) => fn(r.result)))));
  L.push('', `- 表は「中央値（最小〜最大）」、シード ${seeds.join(' / ')}。`, '');
}

/** 前レポートの本測定の表（Markdown）を読む */
function readPrev() {
  if (!existsSync(PREV.report)) return null;
  const lines = readFileSync(PREV.report, 'utf8').split('\n');
  const i = lines.findIndex((x) => x.startsWith('## 本測定'));
  if (i < 0) return null;
  const rows = {};
  for (let k = i + 4; k < lines.length && lines[k].startsWith('|'); k++) {
    const c = lines[k].split('|').map((x) => x.trim());
    rows[Number(c[1])] = { human: c[4], highlander: c[5], abyssal: c[6], maxHuman: c[7], endings: c[8], venues: c[9], dwellings: c[10], concepts: c[11], pacts: c[12], interpreters: c[13], mediated: c[14], trials: c[15], licenseFees: c[17], unlicensed: c[18], militia: c[19] };
  }
  return rows;
}

function sectionCompare(mainRs, baseRs) {
  // 前レポートの表は 8,000 Tick の値なので、Tick 数が違う時は並べない
  const prev = mainTicks === 8000 ? readPrev() : null;
  L.push(`## 基準・前レポート・今回の主要数字（各シード × ${mainTicks} Tick、三機構すべて有効）`, '');
  L.push(`- 基準: ${BASES.join('、')}（このスクリプトの base 条件で同じ環境で測った値。測っていなければ n/a）`);
  L.push(`- 前レポート: ${PREV.commit}（${PREV.report}。表から読んだ値。${prev ? '' : mainTicks === 8000 ? 'ファイルなし' : `8,000 Tick の値なので ${mainTicks} Tick の表には並べない`}）`);
  L.push(`- 今回: ${short}`, '');
  head('シード', '出所', '人間', '山の民', '海の民', '人間の最多', '世界の終わり', '混血出生', '人間同士の出生', '「混血の誕生（累計）」の欄', '施設', '住まい', '概念 試み/命名', '協定 成立/破棄', '通訳', '仲介 会話/売買', '裁き', '免許料', '無免許', '民兵');
  for (const sd of seeds) {
    for (const bs of BASES) {
      const b = baseRs.find((r) => r.seed === sd && (r.base ?? BASE) === bs)?.result;
      if (b) row(sd, `基準 ${bs.slice(0, 7)}`, b.pop.human, b.pop.highlander, b.pop.abyssal, b.maxHumanPop, b.endings, b.birthsHybrid ?? 'n/a', b.birthsPure ?? 'n/a', b.hybridsBornField ?? 'n/a', b.venues, b.dwellings, `${b.conceptsTried}/${b.conceptsNamed}`, `${b.pactsFormed}/${b.pactsBroken}`, b.interpreters, `${b.mediatedTalk}/${b.mediatedTrade}`, b.trials, f(b.licenseFees), b.unlicensed, b.militiaDrafted);
      else row(sd, `基準 ${bs.slice(0, 7)}`, ...Array(18).fill('n/a'));
    }
    const p = prev?.[sd];
    if (p) row(sd, `前 ${PREV.commit}`, p.human, p.highlander, p.abyssal, p.maxHuman, p.endings, 'n/a', 'n/a', 'n/a', p.venues, p.dwellings, p.concepts, p.pacts, p.interpreters, p.mediated, p.trials, p.licenseFees, p.unlicensed, p.militia);
    const d = mainRs.find((r) => r.seed === sd)?.result;
    const fam = d?.stage1?.funnel?.family;
    if (d) row(sd, `今回 ${short}`, d.pop.human, d.pop.highlander, d.pop.abyssal, d.maxHumanPop, d.endings, fam?.birthsHybrid ?? 'n/a', fam?.birthsPure ?? 'n/a', d.stage1?.fix?.hybridsBorn ?? 'n/a', d.venues, d.dwellings, `${d.conceptsTried}/${d.conceptsNamed}`, `${d.pactsFormed}/${d.pactsBroken}`, d.interpreters, `${d.mediatedTalk}/${d.mediatedTrade}`, d.trials, f(d.licenseFees), d.unlicensed, d.militiaDrafted);
    else row(sd, `今回 ${short}`, ...Array(18).fill('n/a'));
  }
  L.push('', '- 混血出生・人間同士の出生は Family の出生の内訳（birthsHybrid / birthsPure。お産で子が亡くなった分は入らない）。「混血の誕生（累計）」の欄（state.totalHybridsBorn）は人間同士の出生でも増える、これまでの欄。');
  L.push('');
  L.push('### 成熟した世界の Tick 時間（基準と今回、同じ環境）', '');
  head('シード', '出所', '区間', '中央値ms', '95%ms', '最大ms', '人口 最小/平均/最大', '所要秒', 'メモリMB');
  for (const sd of seeds) {
    for (const [label, r] of [...BASES.map((bs) => [`基準 ${bs.slice(0, 7)}`, baseRs.find((x) => x.seed === sd && (x.base ?? BASE) === bs)]), [`今回 ${short}`, mainRs.find((x) => x.seed === sd)]]) {
      if (!r) continue;
      for (const [k, w] of Object.entries(r.result.tickTime)) {
        if (!w || k === 'all') continue;
        row(sd, label, `${k}（${w.from}〜${w.to}）`, f(w.median), f(w.p95), f(w.max), `${w.popMin}/${f(w.popMean, 0)}/${w.popMax}`, f(r.result.wallMs / 1000, 0), f(r.result.peakMB, 0));
      }
    }
  }
  L.push('', '- 基準と今回は世界の歩みが違うので、同じ区間でも人口が違う。人口の欄を並べて出す。', '');
}

function sectionGrid(checksRs, gridRs, mainRs) {
  L.push('## 空間索引の一致確認（修正指示 6章）', '');
  L.push(`- 確認した範囲：状態の一致（正確さ）は ${gridTicks} Tick まで。性能改善は未確認（成熟区間を索引なしで測った条件がないため、最適化の効果は主張しない。下の時間の表は「既定の人数下限」と「0人から索引」の比較で、索引なしとの比較ではない）。`, '');
  L.push('- A = 既定の人数下限（規模の spatialIndexMinAgents）、B = 0人から索引を使う。毎 Tick の軽いハッシュ（個体の顔ぶれ・位置・主な値・乱数）と、500 Tick ごとの状態全体のハッシュ（索引そのものは除く）を比べた。');
  L.push('- B では問い合わせのたびに、中心から一辺 2r の正方形の中の個体を「全員を順に調べた結果」と「索引の候補から選んだ結果」で比べた（集合と順序）。', '');
  head('シード', 'Tick', 'A が索引を使い始めた Tick', '最初に食い違った Tick', '直前の一致した Tick', '全体ハッシュ（一致/点検）', '問い合わせ', '集合の食い違い', '順序だけの食い違い', '欠け：区切り後に加わった', '欠け：動いた', '混入：配列にいない', '区切り後の動きの最大', '終了時の within() 点検 数/集合差/順序差', '所要秒');
  for (const r of checksRs) {
    if (r.error) {
      row(r.seed, r.ticks, '失敗', ...Array(12).fill(''));
      continue;
    }
    const d = r.result;
    const a = d.audit;
    row(d.seed, d.ticks, d.gridOnFromA, d.firstDiffTick < 0 ? 'なし' : d.firstDiffTick, d.lastMatchTick, `${d.checkpoints.filter((c) => c.same).length}/${d.checkpoints.length}`, a.queries, a.setMismatch, a.orderMismatch, a.missingAdded, a.missingMoved, a.extraGone, f(a.maxMoved, 4), `${d.probes.probes}/${d.probes.setDiff}/${d.probes.orderDiff}`, f(r.sec, 0));
  }
  L.push('');
  if (!gridAllSame) {
    L.push('- 状態が一致しなかったシードがある（または確認していない）ため、Tick 時間の比較は出さない。', '');
    return;
  }
  L.push('- 全シードで状態が一致したので、同じ世界の Tick 時間として、既定の人数下限（本測定）と0人から索引を使う条件（監査なし）を並べる。', '');
  head('シード', '条件', '区間', '中央値ms', '95%ms', '最大ms', '人口 最小/平均/最大', '索引の区切り 全体/配列の書き換え/動き');
  for (const sd of seeds) {
    for (const [label, r] of [['既定の下限', mainRs.find((x) => x.seed === sd)], ['0人から', gridRs.find((x) => x.seed === sd)]]) {
      if (!r) continue;
      const g = r.result.gridStats;
      for (const [k, w] of Object.entries(r.result.tickTime)) {
        if (!w || k === 'all') continue;
        row(sd, label, `${k}（${w.from}〜${w.to}）`, f(w.median), f(w.p95), f(w.max), `${w.popMin}/${f(w.popMean, 0)}/${w.popMax}`, g ? `${g.rebuilds}/${g.staleRebuilds}/${g.movedRebuilds}` : 'n/a');
      }
    }
  }
  L.push('');
}

const baseRs = results.filter((r) => r.set === 'base' && r.result);
if (modes.has('ablation')) {
  L.push(`## アブレーション（${seeds.length}シード × ${ablationTicks} Tick）`, '');
  sectionAblationSummary(ok.filter((r) => r.set === 'ablation'));
  sectionMain('アブレーションのシードごとの値', ok.filter((r) => r.set === 'ablation'));
}
if (modes.has('main') || modes.has('base')) sectionCompare(ok.filter((r) => r.set === 'main'), baseRs);
sectionMain(`本測定（${seeds.length}シード × ${mainTicks} Tick、三機構すべて有効）`, ok.filter((r) => r.set === 'main'));
if (modes.has('grid')) sectionGrid(results.filter((r) => r.set === 'gridcheck'), ok.filter((r) => r.set === 'grid'), ok.filter((r) => r.set === 'main'));
for (const r of results.filter((x) => x.error && (x.set === 'gridcheck' || x.set === 'base'))) L.push(`- 失敗: ${r.set} シード${r.seed}`, '', '```', r.error, '```', '');

const NOTES = opt('notes', null);
if (NOTES && existsSync(NOTES)) L.push(readFileSync(NOTES, 'utf8'), '');
L.push('## 未接続・取れなかった値', '');
L.push('- 自給と仕事の一巡り（docs/self-provisioning-work-round-fix-spec-2026-12-14.md）で残した近似：海・山の民の自給は人間と同じ細かさにしていない（種族の食料は NativeMetabolism のまま。職に就いた海・山の民の仕事は、今回から仕事場に着いて働いたティックだけ数える）。労働との交換は置いていない（交換は原料・道具・手袋と食料だけ）。自給で「買う」は食事の時の買い物のままで、自給の道中に買いに行く経路はない。一巡りの品の行き先は持ち主の手元の古い巡りから順に割り当て、買った食料と自分で獲った食料は区別しない。食料の仕事で得た獲物の素材（pouch）は一巡りの収穫に入れていない。治療・お産・仲介の一巡りの長さは経路が渡さない（今回から既定の長さ・前の巡りとの差で埋めず、時間の付いていない一巡りとして件数を出す）。');
L.push('- 実収穫：個人の採取（職でない採取の旅）、伐採・鋳造・保存（領域の合計で動く経路）、牧畜の素材、運搬の買い出し（自分の買い物）は一巡りに接続していない。');
L.push('- 実収穫の被害：毒（塩化・霧化）と道具の破損は数えていない（傷を負ったティックだけ）。');
L.push('- 制度予期：治療はつないでいない。民兵は測定器で数えるだけで、個体の担い手は置かない。');
L.push('- 仲介を経た信念：情報を運ぶのは会話の仲介だけ。売買の仲介は信念を運ばないので、件数だけを別欄に出す。');
L.push('- 裁き・免許・民兵：名前のラベルが付く仕組みがないため、ラベルの Tick は n/a。');
L.push('- 概念：利用者は呼び出し側で確定している個体（経験した人・治療者と患者・意見箱を使った人）。担い手は実体の担い手が生きている時だけ。');
L.push('- 第1段階の追加修正（衣の材の溜め場の担い手の採取）で今回も広げていない未接続：care の時間の付いていない一巡り、霧水の全体在庫そのもの、救助の付き添い、stranded の既存の倍率や台本、山の民の越境・残留、sink_to_crystal／climb_home、Sight の遮蔽・霧、間合いの外での斥力回避、覚えた治療者への移動、師の探し方（第3段階）。組織・統治・抗争など第2段階の経路。本人が住まい自体・施設自体・補強する穴自体に在場しているかの接続、パッチの帯域内のx位置、他の harvestProduct の呼び出し先（ConceptEmergence の蓄え場・NecessityConcepts の衣の材の溜め場の担い手は接続済み。残りは IndustrySupplyChainEngine のマクロ産業）、担い手が実体の場所自体に在場しているか、CACHE_CAP で切れた分の行き先。概念の発明・存続・後継者など第3段階の仕組み。');
L.push('');

L.push(`- 空間索引：正確さは ${gridTicks} Tick までの状態一致で確認。性能改善は未確認（成熟区間の索引なし条件を測っていない）。`, '');

mkdirSync('reports', { recursive: true });
const path = `reports/${date}-${short}-${TAG}${modes.size < 4 ? `-${[...modes].join("-")}` : ""}.md`;
writeFileSync(path, L.join('\n'));
writeFileSync('reports/latest.md', [`<!-- 最新の測定：${path} と同じ内容 -->`, '', ...L].join('\n'));
console.error(`書き出し: ${path}`);
