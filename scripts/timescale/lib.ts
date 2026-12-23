/** 時間尺度の検証で共通に使う：世界の作成とフィンガープリント */
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import type { SimulationWorldState } from '../../src/models/WorldState';

export const newEngine = (seed: number): SimulationEngine => new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);

/** 全個体を配列順に、id・種族・座標・速度・体・年齢・寿命・伴侶・W でつないだ文字列から作る 64bit のハッシュ（FNV-1a を2本） */
export function fingerprint(s: SimulationWorldState): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9747b28c;
  const add = (text: string): void => {
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ (c + i), 0x01000193);
    }
  };
  for (const a of s.agents)
    add([a.id, a.species, a.x, a.y, a.vx, a.vy, a.energy, a.satiety, a.age, a.maxAge, a.noise, a.saltLevel, a.etherealness, a.partnerId, ...a.w].join(',') + ';');
  for (const t of s.threats) add([t.id, t.kind, t.x, t.y, t.hp].join(',') + ';');
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export const countOf = (s: SimulationWorldState): Record<string, number> => {
  const n: Record<string, number> = { highlander: 0, abyssal: 0, human: 0 };
  for (const a of s.agents) n[a.species]++;
  return n;
};
