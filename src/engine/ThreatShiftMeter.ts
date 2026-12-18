/**
 * 測定のみ：社会の者の脅威反応の対象の分け方（人間：働けない子／働ける力ありの独り立ち前の子／独り立ちした大人・山の民・海の民）。
 */
import type { WorldAgent } from '../models/WorldAgent';

export function threatGroup(a: WorldAgent): string {
  if (a.species === 'highlander') return '山の民';
  if (a.species === 'abyssal') return '海の民';
  return a.tooYoungToWork ? '人間・働けない子' : a.independent ? '人間・独り立ちした大人' : '人間・働ける力ありの独り立ち前の子';
}
