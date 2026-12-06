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
      `- 出自: ${e.originDesc} / 思考偏差 W: (${e.w.map((v) => v.toFixed(2)).join(', ')}) / 昇格時人口: ${e.worldContext.popAtBirth}名`
    );
    lines.push('');
    e.paragraphs.forEach((p) => lines.push(p));
    lines.push('');
    lines.push(`- 時代の市井・情景: ${e.streetScene}`);
    lines.push(`- ユニーク遺物: ${e.artifactName} ── ${e.artifactLore}`);
    lines.push(`- 派生量産品: ${e.massProduct} ── ${e.massProductLore}`);
    lines.push(`- ${e.fateOutcomeText}`);
    lines.push('');
  });

  return lines.join('\n');
}
