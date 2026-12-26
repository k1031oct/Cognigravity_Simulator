/** 世界の指紋（scripts/timescale/lib）に入らない値のハッシュ：接触の記憶・器の外の積み・蓄積の記録・伴侶（読むだけ） */
export function extHash(s: { agents: any[] }): string {
  let h = 0x811c9dc5;
  for (const a of s.agents) {
    const text = JSON.stringify([
      a.id,
      a.partnerId,
      a.contacts.map((c: any) => [c.fromId, c.strength, c.refreshed, c.guessW ?? null, c.trust ?? null]),
      a.seenPending.map((c: any) => [c.fromId, c.strength, c.refreshed]),
      a.bondWith.map((c: any) => [c.id, c.v, c.t, c.offer ?? null, c.offerSeen ?? null]),
    ]);
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
