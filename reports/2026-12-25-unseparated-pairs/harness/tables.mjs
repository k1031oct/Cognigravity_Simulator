// A の記録から表を出す（成立の静的値・成立後の拍・申し出の行方）。使い方: node tables.mjs Aの出力先
import { readFileSync } from 'node:fs';
const j = JSON.parse(readFileSync(`${process.argv[2]}/summary.json`, 'utf8'));
const sp = (x) => (x === 'highlander' ? '山' : '海');
console.log('## 成立');
for (const f of j.formations) {
  const s = f.static;
  const w = (a) => `${a.fromY}-${a.toY}(死${a.deathY})`;
  console.log(`t${f.tick} ${f.pair} 女${f.female}(${sp(f.f.species)} 比${f.f.ageRatio} age${Math.round(f.f.age)}/${f.f.maxAge} E${f.f.energy} S${f.f.satiety} ${f.f.genesis}) 男${f.male}(${sp(f.m.species)} 比${f.m.ageRatio} E${f.m.energy} S${f.m.satiety} ${f.m.genesis}) ${f.distM}m 窓[年] 女${w(s.female)} 男${w(s.male)} 重なり${s.overlap ? s.overlap.fromY + '-' + s.overlap.toY : 'なし'} basePlan=${f.f.basePlan || f.m.basePlan} 写し往復=${f.snapshot.roundTrip}`);
  for (const [k, b] of Object.entries(s.builders)) console.log(`   建てる=${k === 'female' ? '女' : '男'} ${b.chosen ? '選定' : '候補なし→代替式'} ${b.distM}m 水${b.water} 傾${b.slope} 段${b.level} 帯${b.band} 材まで${b.siteToMaterialM}m 手の届く=${b.materialInReachAtSite} drive=${b.drive.drive}${b.drive.体力不足 ? ' 体力不足' : ''}`);
}
console.log('## 成立後（拍ごと。1500 拍まで）');
for (const a of j.after) console.log(JSON.stringify(a));
console.log('## 申し出の行方');
const fate = {};
for (const p of j.pairs) for (const o of p.offers) {
  const why = o.consentedTick ? '同意' : p.formed ? '同じ組が相手側で成立' : (p.closeWhy ?? '1500拍の時点で継続');
  const key = `${why} / 相手の蓄積を止めた最初のゲート:${o.consentedTick ? '-' : o.endingGate}`;
  fate[key] = (fate[key] ?? 0) + 1;
  console.log(`t${o.tick} ${p.pair} 申出${o.offerer}(${sp(o.offererSpecies)}${o.offererSex[0]}) v${o.vOfferer.toFixed(2)} 相手v${o.vTarget.toFixed(2)} 見えた${o.targetSees} 残った${o.kept} 同意${o.consentedTick ?? '-'} 相手の後の蓄積拍${o.targetAccBeatsAfterOffer} 最終${o.targetLastAccTick ?? '-'} 止めた=${o.endingGate ?? '-'} 相手vmax${o.targetVMax} 増分${o.targetMeanGain ?? '-'} 不足拍${o.beatsShortAtOwnGain ?? '-'} 閉じ=${p.closeWhy ?? '継続'}@${p.closed ?? '-'} 後のゲート${JSON.stringify(o.gatesAfterOffer)}`);
}
console.log('## 行方の集計', JSON.stringify(fate, null, 1));
