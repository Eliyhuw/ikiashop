import { Pressable, View } from "react-native";
import { B } from "./brand";
import { T } from "./kit";

/**
 * Onglets « segmentés » (comme le contrôle segmenté iOS) : une piste arrondie, le segment actif en relief,
 * de fins séparateurs entre les segments inactifs. Couleurs de l'app, texte toujours noir.
 */
export function SegmentedTabs<V extends string>({ items, value, onChange }: { items: { id: V; label: string }[]; value: V; onChange: (id: V) => void }) {
  const active = items.findIndex((item) => item.id === value);
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: B.goldSoft, borderRadius: 10, padding: 2, marginBottom: 14 }}>
      {items.map((item, i) => {
        const on = i === active;
        const showSeparator = i > 0 && !on && i - 1 !== active; // pas de trait à côté du segment actif
        return (
          <Pressable key={item.id} onPress={() => onChange(item.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[{ flex: 1, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: on ? B.gold : "transparent" },
              on && { shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 }]}>
            <View pointerEvents="none" style={{ position: "absolute", left: -1, top: 9, bottom: 9, width: 1, backgroundColor: showSeparator ? "rgba(0,0,0,0.18)" : "transparent" }} />
            <T style={{ fontSize: 14, fontWeight: on ? "700" : "600", color: "#000000" }} numberOfLines={1}>{item.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
