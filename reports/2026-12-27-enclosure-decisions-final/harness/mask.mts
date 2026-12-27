import { writeFileSync } from 'node:fs';
const [root, seed, out] = process.argv.slice(2);
const G = await import(`${root}/src/models/Geography.ts`); const P = await import(`${root}/src/models/geo/PlaceMaps.ts`);
writeFileSync(out, P.placeMapsOf(G.useGeography(+seed)).noStart);
