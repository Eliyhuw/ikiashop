import { forwardRef } from "react";
import { StyleSheet, Text as BaseText, TextInput as BaseInput, type StyleProp, type TextInputProps, type TextProps, type TextStyle } from "react-native";

/**
 * Police de l'app : SF Pro Display (5 graisses, alphabet latin).
 * Une police ajoutée à la main n'a pas de gras automatique : chaque graisse est un fichier,
 * et `applyFont` choisit le bon fichier d'après le `fontWeight` du style (400, 500, 600, 700, 800).
 */
export const FONT_ASSETS = {
  "SFProDisplay-Regular": require("@/assets/fonts/SFProDisplay-Regular.otf"),
  "SFProDisplay-Medium": require("@/assets/fonts/SFProDisplay-Medium.otf"),
  "SFProDisplay-Semibold": require("@/assets/fonts/SFProDisplay-Semibold.otf"),
  "SFProDisplay-Bold": require("@/assets/fonts/SFProDisplay-Bold.otf"),
  "SFProDisplay-Heavy": require("@/assets/fonts/SFProDisplay-Heavy.otf"),
};

export const FONT_REGULAR = "SFProDisplay-Regular";

function faceFor(weight: TextStyle["fontWeight"]) {
  const w = weight === "bold" ? 700 : weight === "normal" || weight == null ? 400 : parseInt(String(weight), 10) || 400;
  if (w < 450) return "SFProDisplay-Regular";
  if (w < 550) return "SFProDisplay-Medium";
  if (w < 650) return "SFProDisplay-Semibold";
  if (w < 750) return "SFProDisplay-Bold";
  return "SFProDisplay-Heavy";
}

/** Remplace fontFamily + fontWeight par le fichier de police correspondant. */
export function applyFont(style?: StyleProp<TextStyle>): TextStyle {
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
  const family = flat.fontFamily;
  // On ne touche pas à une police étrangère explicitement demandée (ex. monospace).
  if (family && family !== "DM Sans" && !family.startsWith("SFProDisplay")) return flat;
  return { ...flat, fontFamily: faceFor(flat.fontWeight), fontWeight: undefined };
}

export const FText = forwardRef<BaseText, TextProps>(function FText({ style, ...props }, ref) {
  return <BaseText ref={ref} {...props} style={applyFont(style)} />;
});

export const FTextInput = forwardRef<BaseInput, TextInputProps>(function FTextInput({ style, ...props }, ref) {
  return <BaseInput ref={ref} {...props} style={applyFont(style as StyleProp<TextStyle>)} />;
});
