/**
 * ステータスウィンドウの中身（指標・個体・偉人・プレイヤー・ログ）を描く。新しい統計項目は足さず、本実装に既にある情報を移したもの
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { SimulatorViewModel } from '../viewmodels/SimulatorViewModel';
import type { SimulatorUiState } from '../state/SimulatorUiState';
import { PLAYER_ACT_LABELS, POLICIES, POLICY_ACT_LABELS, TELL_TOPIC_LABELS } from '../models/PlayerTypes';
import type { InterventionMetrics } from '../engine/PlayerCharacters';

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** 人口と種族・生態系と経済・W の値 */
export function renderMetrics(ui: SimulatorUiState): void {
    // メトリクス更新
    const latest = ui.latestMetrics;
    if (latest) {
      document.getElementById('hybrid-counter')!.textContent =
        `${latest.rebelCount}人 / ${latest.totalHybridsBorn}人`;
      document.getElementById('total-pop')!.textContent =
        `総人口: ${latest.totalPop}（食料自律収束）`;
      document.getElementById('pop-yama')!.textContent = `⛰️ 山の民: ${latest.yamaPop}`;
      document.getElementById('pop-human')!.textContent = `⚖️ 人間(混血系): ${latest.humanPop}`;
      document.getElementById('pop-umi')!.textContent = `🌊 海の民: ${latest.umiPop}`;

      const tot = latest.totalPop || 1;
      (document.getElementById('bar-yama') as HTMLElement).style.width =
        `${(latest.yamaPop / tot) * 100}%`;
      (document.getElementById('bar-human') as HTMLElement).style.width =
        `${(latest.humanPop / tot) * 100}%`;
      (document.getElementById('bar-umi') as HTMLElement).style.width =
        `${(latest.umiPop / tot) * 100}%`;

      document.getElementById('stat-wealth')!.textContent = latest.totalWealth.toLocaleString();
      document.getElementById('stat-core-mem')!.textContent = latest.coreMemory.toLocaleString();
      document.getElementById('stat-yama-metrics')!.textContent =
        `${latest.kirimizuStock} / ${ui.sandArtCount} / ${ui.dispersedCount}`;
      document.getElementById('stat-noise')!.textContent = `${Math.round(latest.avgNoise)}%`;
      document.getElementById('stat-repel')!.textContent =
        `${latest.activePairs}組 / ${latest.avgRepulsion.toFixed(2)}x`;
      document.getElementById('stat-incidents')!.textContent =
        `${latest.statues}体 / ${latest.naturalDeaths}`;

      document.getElementById('stat-biomass')!.textContent = `${Math.round(latest.wildBiomassIndex)}%`;
      document.getElementById('stat-food')!.textContent =
        latest.foodSufficiency !== null
          ? `${latest.foodSufficiency.toFixed(2)}（${ui.foodRegimeLabel}）`
          : '-';
      document.getElementById('stat-food-stock')!.textContent =
        `生 ${Math.round(latest.rawFoodStock)} / 保存 ${Math.round(latest.preservedFoodStock)}`;
      document.getElementById('stat-sectors')!.textContent =
        `${latest.primarySectorPop} / ${latest.secondarySectorPop} / ${latest.tertiarySectorPop}`;
      document.getElementById('stat-conflicts')!.textContent = `${latest.internalConflicts}`;
      document.getElementById('stat-communities')!.textContent =
        latest.activeCommunityTypes.length > 0 ? latest.activeCommunityTypes.join(' / ') : 'なし';

      document.getElementById('lbl-w1')!.textContent =
        `w1:${latest.w1 >= 0 ? '+' : ''}${latest.w1.toFixed(2)}`;
      document.getElementById('lbl-w2')!.textContent =
        `w2:${latest.w2 >= 0 ? '+' : ''}${latest.w2.toFixed(2)}`;
      document.getElementById('lbl-w3')!.textContent =
        `w3:${latest.w3 >= 0 ? '+' : ''}${latest.w3.toFixed(2)}`;
      document.getElementById('lbl-w4')!.textContent =
        `w4:${latest.w4 >= 0 ? '+' : ''}${latest.w4.toFixed(2)}`;
    }

}

/** 個体（地図でタップした人） */
export function renderInspector(ui: SimulatorUiState): void {
    // 個体インスペクタ
    const insp = document.getElementById('agent-inspector')!;
    document.getElementById('agent-empty')?.classList.toggle('hidden', ui.selectedAgent !== null);
    if (ui.selectedAgent) {
      const sa = ui.selectedAgent;
      insp.classList.remove('hidden');
      document.getElementById('insp-name')!.textContent = sa.displayName;
      document.getElementById('insp-species')!.textContent = sa.speciesLabel;
      document.getElementById('insp-role')!.textContent = sa.role;
      document.getElementById('insp-scale-val')!.textContent = sa.scaleText;
      (document.getElementById('insp-scale-bar') as HTMLElement).style.width = `${sa.scalePercent}%`;
      document.getElementById('insp-energy-val')!.textContent = sa.energyText;
      (document.getElementById('insp-energy-bar') as HTMLElement).style.width = `${sa.energyPercent}%`;
      document.getElementById('insp-noise-val')!.textContent = sa.noiseText;
      (document.getElementById('insp-noise-bar') as HTMLElement).style.width =
        `${sa.rebellionPercent}%`;
      document.getElementById('insp-heritage')!.textContent = sa.heritagePosture;
      document.getElementById('insp-artifact')!.textContent = sa.artifactName;
      document.getElementById('insp-w12')!.textContent = sa.w12Text;
      document.getElementById('insp-w34')!.textContent = sa.w34Text;
      document.getElementById('insp-intent')!.textContent = sa.intent;
    } else {
      insp.classList.add('hidden');
    }

}

  /** 投入したプレイヤーキャラクターの様子と、介入なしのベースラインとの比較 */
export function renderPlayers(world: SimulationWorldState, viewModel: SimulatorViewModel): void {
  const list = document.getElementById('pc-list');
  if (list) {
    const byId = new Map(world.agents.filter((a) => a.player).map((a) => [a.id, a]));
    list.innerHTML = world.players.list
      .map((r) => {
        const d = POLICIES[r.policy];
        const a = byId.get(r.agentId);
        const trust = r.trustDays > 0 ? (r.trustSum / r.trustDays).toFixed(2) : '—';
        const acts = r.policy === 'merchant' ? r.acts.toFixed(1) : String(Math.round(r.acts));
        const state = r.endedTick !== null ? `Tick ${r.endedTick} に去った` : a ? escapeHtml(a.intent) : '';
        return `<div class="rounded-lg border border-fuchsia-900/50 bg-slate-950/70 p-2 text-[11px] leading-relaxed">
          <div class="flex justify-between"><span class="font-bold text-fuchsia-300">${escapeHtml(d.label)} #${r.agentId}</span><span class="font-mono text-slate-500">Tick ${r.insertedTick}〜</span></div>
          <div class="text-slate-300">${escapeHtml(POLICY_ACT_LABELS[r.policy])} <b class="font-mono text-slate-100">${acts}</b>・信頼（1km 以内の S 平均）<b class="font-mono text-slate-100">${trust}</b>・S≥0.9 の人 <b class="font-mono text-slate-100">${r.closeAllies}</b></div>
          <div class="text-slate-400">組織 ${r.orgType ? escapeHtml(r.orgType) : 'なし'}・${r.territoryId !== null ? `領域 ${r.territoryId} に住む` : '領域に住まない'}${a?.interpreter ? '・通訳' : ''}${a?.diplomat ? '・外交の口' : ''}</div>
          <div class="text-slate-500 truncate">${state}</div>
        </div>`;
      })
      .join('');
  }
  // 介入の行いと、その後の跡（engine/PlayerActs。新しい順）
  const acts = world.players.acts ?? [];
  const actBox = document.getElementById('pc-acts');
  if (actBox) {
    actBox.classList.toggle('hidden', acts.length === 0);
    actBox.innerHTML = `<h4 class="text-xs font-bold text-fuchsia-300 mb-1">行いと、その後</h4>${[...acts]
      .reverse()
      .slice(0, 30)
      .map((x) => {
        const after: string[] = [];
        if (x.rootId !== undefined) after.push(`後でこの話を新しく知った人 <b class="font-mono text-slate-100">${x.reached.length}</b>`);
        if (x.taken !== undefined) after.push(`取られた回数 <b class="font-mono text-slate-100">${x.taken}</b>`);
        if (x.went?.length) after.push(`駆けつけた人 <b class="font-mono text-slate-100">${x.arrived?.length ?? 0}</b>／向かった人 <b class="font-mono text-slate-100">${x.went.length}</b>`);
        for (const c of x.chronicle) after.push(`📖 拍 ${c.tick} に年代記へ：${escapeHtml(c.name)}`);
        return `<div class="border-t border-slate-800 py-1 text-[11px] leading-relaxed"><span class="font-mono text-slate-500">拍 ${x.tick}</span> <b class="${x.ok ? 'text-fuchsia-200' : 'text-slate-500'}">${PLAYER_ACT_LABELS[x.kind]}${x.topic && x.kind === 'tell' ? `（${TELL_TOPIC_LABELS[x.topic]}）` : ''}</b> <span class="text-slate-300">${escapeHtml(x.note)}</span>${after.length > 0 ? `<div class="text-slate-400">${after.join('・')}</div>` : ''}</div>`;
      })
      .join('')}<p class="mt-1 text-[10px] text-slate-500">人づて・記録・別の目撃で知った人も数えます。行いのせいで起きたとは限りません。</p>`;
  }
  const box = document.getElementById('pc-compare');
  if (!box) return;
  const cmp = viewModel.getComparison();
  if (!cmp) {
    box.classList.toggle('hidden', !viewModel.isComparing());
    if (viewModel.isComparing()) box.innerHTML = '<p class="text-[11px] text-slate-400">介入しなかった世界を進めています…</p>';
    return;
  }
  box.classList.remove('hidden');
  const rows: [string, (m: InterventionMetrics) => string][] = [
    ['人間（介入者を除く）', (m) => String(m.humans)],
    ['山の民・海の民', (m) => `${m.highlanders}・${m.abyssals}`],
    ['年代記に記された人・物', (m) => String(m.chronicled)],
    ['人間の飢えの割合', (m) => `${(100 * m.hungerShare).toFixed(0)}%`],
    ['生きた領域・統治', (m) => `${m.territories}・${m.governed}`],
    ['組織', (m) => String(m.organizations)],
    ['W の標準偏差', (m) => m.wSd.map((v) => v.toFixed(2)).join(' / ')],
    ['成った売り買い', (m) => String(m.trades)],
    ['妨害・協定', (m) => `${m.obstructions}・${m.pacts}`],
    ['書かれた記録', (m) => String(m.records)],
    ['通訳・運ぶ担い手', (m) => `${m.interpreters}・${m.carriers}`],
    ['介入者と NPC の S 平均', (m) => (m.meanSToPlayers === null ? '—' : m.meanSToPlayers.toFixed(3))],
  ];
  box.innerHTML = `<table class="w-full text-[11px]"><thead><tr class="text-slate-500"><th class="text-left font-medium">Tick ${cmp.current.tick} の比較</th><th class="text-right font-medium">介入した世界</th><th class="text-right font-medium">介入しなかった世界</th></tr></thead><tbody>${rows
    .map(([label, f]) => `<tr class="border-t border-slate-800"><td class="text-slate-400">${label}</td><td class="text-right font-mono text-fuchsia-200">${f(cmp.current)}</td><td class="text-right font-mono text-slate-300">${f(cmp.baseline)}</td></tr>`)
    .join('')}</tbody></table><p class="mt-1 text-[10px] text-slate-500">差には介入者の行いと、その後の偶然の揺らぎの両方が含まれます。</p>`;
}

export function renderLegendSlots(ui: SimulatorUiState): void {
  const container = document.getElementById('legend-cards-container')!;
  container.innerHTML = ui.legendSlots
    .map((slot) => {
      if (slot.isForged) {
        return `
          <div data-forged-card="true" class="cursor-pointer p-2.5 rounded-lg bg-slate-950 border border-slate-700/90 hover:border-amber-500/60 transition flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-1">
                <span class="text-[10px] font-mono text-slate-400">${escapeHtml(slot.phaseCode)}</span>
                <span class="text-[9px] font-mono px-1.5 py-0.2 rounded ${slot.badgeClass}">${escapeHtml(slot.badgeText)}</span>
              </div>
              <div class="font-serif text-xs font-bold mt-0.5 truncate" style="color:${escapeHtml(slot.color)}">${escapeHtml(slot.fullName)}</div>
              <div class="text-[10px] text-slate-300 truncate mt-0.5">${escapeHtml(slot.eraShortTitle)}</div>
            </div>
            <div class="mt-1.5 pt-1 border-t border-slate-800/80 text-[9px] text-amber-300/90 truncate">
              🗡️ ${escapeHtml(slot.artifactName)}
            </div>
          </div>
        `;
      }
      return `
        <div class="p-2.5 rounded-lg border ${slot.isNext ? 'bg-slate-850 border-sky-500/40' : 'bg-slate-950/50 border-slate-800/60 opacity-50'} flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-mono text-slate-400">${escapeHtml(slot.phaseCode)}</span>
              <span class="text-[9px] font-mono ${slot.badgeClass}">${escapeHtml(slot.badgeText)}</span>
            </div>
            <div class="text-xs font-bold text-slate-500 mt-1">？？？</div>
          </div>
          <p class="text-[9px] text-slate-500 mt-1.5 leading-tight">${escapeHtml(slot.eraShortTitle)}</p>
        </div>
      `;
    })
    .join('');
}

export function renderLogs(ui: SimulatorUiState): void {
  const logEl = document.getElementById('event-log')!;
  logEl.innerHTML = ui.logs
    .map(
      (item) =>
        `<div class="${item.colorClass}">[Day ${item.day} / T${item.tick}] ${escapeHtml(item.message)}</div>`
    )
    .join('');
}
