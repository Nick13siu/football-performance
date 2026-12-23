import type { Pick } from './PlaylistPicks';

/** Video braucht ein Handtuch als Gerät (nicht nur optional). Nick, 23.12.: keine Handtuch-Übungen als Standard. */
export const needsTowel = (p: Pick) => /Handtuch/i.test(p.needs ?? '') && !/Handtuch (optional|oder)|oder T-Shirt|Stock, Handtuch/i.test(p.needs ?? '');
/** Material am Ort vorhanden? Unbekanntes Material gilt nicht als vorhanden. have fehlt = keine Ortsangabe. */
export const videoGearOk = (p: Pick, have?: Set<string>) => !!p.gear && (!have || p.gear.every((g) => have.has(g)));
/** Material-Tag in wenigen Wörtern. */
export function gearTag(p: Pick): string {
  const label: Record<string, string> = { dumbbells: 'Kurzhanteln', pullup_bar: 'Stange', band: 'Band', plyobox: 'Box', backpack: 'Rucksack', ab_roller: 'Ab-Roller' };
  const parts = (p.gear ?? []).map((g) => label[g] ?? g);
  if (needsTowel(p)) parts.push('Handtuch');
  return parts.length ? parts.join(', ') : 'ohne Gerät';
}
