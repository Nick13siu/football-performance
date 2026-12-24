/** Bild zum Lebensmittel (Nick, 24.12.: mehr Bilder, weniger Text). Emoji = offline, kein Bild-Download. */
const MAP: [RegExp, string][] = [
  [/joghurt|skyr|quark|müsli|porridge|haferflocken|hafer|dinkelflocken|overnight|bowl/i, '🥣'], [/reiswaffel|maiswaffel|waffel/i, '🍘'],
  [/toast|brot|brötchen|sandwich|bagel/i, '🍞'], [/wrap|burrito/i, '🌯'], [/pfannkuchen|pancake/i, '🥞'],
  [/smoothie|shake|iso|getränk|saft/i, '🥤'], [/milch|kakao/i, '🥛'],
  [/banane/i, '🍌'], [/apfel|äpfel/i, '🍎'], [/orange|mandarine/i, '🍊'], [/erdbeer/i, '🍓'], [/beere/i, '🫐'], [/dattel/i, '🌴'], [/rosine|traube/i, '🍇'],
  [/reis/i, '🍚'], [/nudel|pasta|spaghetti/i, '🍝'], [/kartoffel/i, '🥔'], [/riegel|schoko/i, '🍫'], [/honig/i, '🍯'], [/nuss|nüsse|erdnuss|mandel/i, '🥜'],
  [/käse|feta|mozzarella/i, '🧀'], [/\bei\b|eier|omelett|rührei/i, '🥚'], [/hähnchen|huhn|pute/i, '🍗'], [/lachs|thunfisch|fisch/i, '🐟'],
  [/avocado/i, '🥑'], [/salat/i, '🥗'], [/tomate/i, '🍅'], [/paprika/i, '🫑'], [/möhre|karotte/i, '🥕'], [/gurke/i, '🥒'], [/brokkoli|gemüse/i, '🥦'], [/keks/i, '🍪'], [/gummi/i, '🍬'], [/wasser/i, '💧'],
];
export function foodEmoji(text: string): string {
  for (const [re, e] of MAP) if (re.test(text)) return e;
  return '🍽️';
}
