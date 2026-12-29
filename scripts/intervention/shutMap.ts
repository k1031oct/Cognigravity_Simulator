/**
 * 画面の通し mapWalk.cjs に渡す、通れない辺の表（民の歩みと手の歩みが使うものと同じ placeMapsOf）を JSON で書き出す。src の振る舞いには触らない。
 *
 * 使い方: npx tsx scripts/intervention/shutMap.ts <シード> > shut.json
 */
import { activeGeography, homeland, useGeography } from '../../src/models/Geography';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS } from '../../src/models/geo/GeoGrid';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';

declare const process: { argv: string[] };
useGeography(Number(process.argv[2]));
const { shut, noStart } = placeMapsOf(activeGeography());
console.log(JSON.stringify({ cols: GEO_COLS, rows: GEO_ROWS, perX: GEO_PER_X, perY: GEO_PER_Y, N: SHUT_N, E: SHUT_E, S: SHUT_S, W: SHUT_W, home: homeland(), shut: [...shut], noStart: [...noStart] }));
