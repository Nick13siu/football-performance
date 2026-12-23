import type { Pick } from './PlaylistPicks';

/** Video braucht ein Handtuch als Gerät (nicht nur optional). Nick, 23.12.: keine Handtuch-Übungen als Standard. */
export const needsTowel = (p: Pick) => /Handtuch/i.test(p.needs ?? '') && !/Handtuch (optional|oder)|oder T-Shirt|Stock, Handtuch/i.test(p.needs ?? '');
/** Geräte eines Videos; Handtuch-Übungen macht Nick mit dem Band (23.12.), also zählt dann das Band. */
export const videoGear = (p: Pick): string[] | undefined => (p.gear && needsTowel(p) && !p.gear.includes('band') ? [...p.gear, 'band'] : p.gear);
/** Material am Ort vorhanden? Unbekanntes Material gilt nicht als vorhanden. have fehlt = keine Ortsangabe. */
export const videoGearOk = (p: Pick, have?: Set<string>) => { const g = videoGear(p); return !!g && (!have || g.every((x) => have.has(x))); };
/** Material-Tag in wenigen Wörtern. */
export function gearTag(p: Pick): string {
  const label: Record<string, string> = { dumbbells: 'Kurzhanteln', pullup_bar: 'Stange', band: 'Band', plyobox: 'Box', backpack: 'Rucksack', ab_roller: 'Ab-Roller' };
  const parts = (p.gear ?? []).filter((g) => !(needsTowel(p) && g === 'band')).map((g) => label[g] ?? g);
  if (needsTowel(p)) parts.push('Band statt Handtuch');
  return parts.length ? parts.join(', ') : 'ohne Gerät';
}

/** Kurzer Videotitel für Listen: Teil vor „|“ oder „–“, höchstens ca. 40 Zeichen. */
export const shortTitle = (t: string) => { const x = t.split(/ [|–-] /)[0]; return x.length > 42 ? x.slice(0, 40).trimEnd() + '…' : x; };
