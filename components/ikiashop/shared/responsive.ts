import { Dimensions } from "react-native";

/**
 * Tailles de police adaptées à la largeur de l'écran (équivalent « media query »).
 * Les valeurs écrites dans le code (14, 16, 26…) sont les tailles de référence ;
 * `fs()` les réduit selon le téléphone. Sur le web / bureau, la coque de l'app est
 * limitée à ~430 px : on plafonne donc la largeur utilisée pour le calcul.
 *
 *   largeur < 340  → très petit téléphone  (×0.78)
 *   largeur < 375  → petit téléphone       (×0.82)
 *   largeur < 410  → téléphone standard    (×0.86)
 *   largeur < 480  → grand téléphone       (×0.90)
 *   largeur ≥ 480  → tablette / web        (×0.94)
 */
const BREAKPOINTS: { max: number; factor: number }[] = [
  { max: 340, factor: 0.78 },
  { max: 375, factor: 0.82 },
  { max: 410, factor: 0.86 },
  { max: 480, factor: 0.9 },
  { max: Infinity, factor: 0.94 },
];

export function screenWidth() {
  return Dimensions.get("window").width;
}

export function fontFactor(width = screenWidth()) {
  return (BREAKPOINTS.find((b) => width < b.max) ?? BREAKPOINTS[BREAKPOINTS.length - 1]).factor;
}

/** Taille de police responsive (arrondie au demi-point). */
export function fs(size: number) {
  return Math.round(size * fontFactor() * 2) / 2;
}

/** Téléphone (< 480 px) : sert à réduire les marges, comme une media query `max-width: 480px`. */
export function isMobile() {
  return screenWidth() < 480;
}