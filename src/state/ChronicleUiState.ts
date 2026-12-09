/**
 * 長編編纂年代記モーダルの不変UI状態モデル ChronicleUiState（DATA_FLOW.md 第3節準拠）
 */

import type { ChronicleEntry } from '../models/types';

export interface ChronicleUiState {
  isOpen: boolean;
  worldSeed: number;
  eraName: string;
  tick: number;
  cycleCount: number;
  entries: readonly ChronicleEntry[];
}

/**
 * 編纂年代記をクリップボードコピー用のMarkdownテキストに整形する
 */
export function formatChronicleMarkdown(state: ChronicleUiState): string {
  const lines: string[] = [
    `# 二元坩堝 世界線 #${state.worldSeed}（サイクル ${state.cycleCount}）長編編纂年代記`,
    `到達時代: ${state.eraName} (Tick ${state.tick})`,
    '',
  ];

  state.entries.forEach((e, idx) => {
    lines.push(`## ${idx + 1}. ${e.fullName}（${e.eraTitle}）`);
    lines.push(
      `- 出自: ${e.originDesc} / 思考偏差 W: (${e.w.map((v) => v.toFixed(2)).join(', ')}) / 記された時の人口: ${e.worldContext.popAtBirth}名 / 語る人（最大）: ${e.renownPeak}`
    );
    lines.push('');
    e.paragraphs.forEach((p) => lines.push(p));
    lines.push('');
    lines.push(`- 起点の行い: ${e.originDeed}（Tick ${e.originTick}） / 記されたのは Tick ${e.birthTick}`);
    if (e.artifactName) lines.push(`- 物語を運ぶ物: ${e.artifactName} ── ${e.artifactLore}`);
    lines.push(`- 語られ方: ${e.status === 'told' ? '今も語られている' : '忘れられた'}`);
    lines.push(`- ${e.fateOutcomeText}`);
    lines.push('');
  });

  return lines.join('\n');
}
