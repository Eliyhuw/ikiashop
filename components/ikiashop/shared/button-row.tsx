import type { ReactNode } from "react";
import { View } from "react-native";

/**
 * Deux boutons sur une même ligne, comme « Modifier / Supprimer » des cartes d'articles :
 * l'action principale (or) à gauche, l'action secondaire (contour) à droite.
 * `balanced` : deux moitiés égales, pour les libellés longs.
 */
export function ButtonRow({ primary, secondary, balanced }: { primary: ReactNode; secondary: ReactNode; balanced?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "stretch" }}>
      <View style={{ flex: 1, marginRight: balanced ? 12 : 40 }}>{primary}</View>
      <View style={balanced ? { flex: 1 } : { minWidth: 130 }}>{secondary}</View>
    </View>
  );
}
