/**
 * Filtre automatique des articles : refuse un nom, une marque ou une description contenant un terme interdit.
 * Les mots sont comparés sans accents ni majuscules, mot entier uniquement (« unisexe » n'est pas « sexe »).
 * Complète cette liste selon tes besoins.
 */
const TERMS = [
  // armes et explosifs
  "arme a feu", "armes a feu", "pistolet", "revolver", "fusil", "carabine", "kalachnikov", "munition", "munitions",
  "grenade", "explosif", "explosifs", "dynamite", "poudre a canon", "taser",
  // drogues
  "cannabis", "haschich", "hashish", "cocaine", "heroine", "ecstasy", "mdma", "lsd", "methamphetamine", "amphetamine", "opium", "marijuana", "weed",
  // contenu sexuel
  "porno", "pornographie", "pornographique", "xxx", "escort", "prostitution", "sextoy", "sex toy",
  // fraude et contrefaçon
  "contrefacon", "contrefait", "faux billets", "faux papiers", "faux passeport", "carte bancaire volee",
  // arabe : drogue, hachich, arme
  "مخدرات", "حشيش", "سلاح",
];

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, " ").trim();

/** Renvoie le premier terme interdit trouvé, ou null. */
export function findForbiddenTerm(...texts: Array<string | null | undefined>): string | null {
  const haystack = ` ${normalize(texts.filter(Boolean).join(" "))} `;
  return TERMS.find((term) => haystack.includes(` ${term} `)) ?? null;
}
