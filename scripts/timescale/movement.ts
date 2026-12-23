/** 1日行動の確認で使う：座標の控えと、社会のリズムの夜（日中の行き先の区切りと同じ） */
import type { SimulationWorldState } from '../../src/models/WorldState';

export const travelled = (s: SimulationWorldState): Map<number, { x: number; y: number }> => new Map(s.agents.map((a) => [a.id, { x: a.x, y: a.y }]));
export const isNight = (rhythm: number): boolean => rhythm < 0.22 || rhythm > 0.62;
