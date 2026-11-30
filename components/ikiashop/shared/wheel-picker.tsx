import { useEffect, useMemo, useRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { B } from "./brand";
import { T } from "./kit";
import { fs } from "./responsive";

export type WheelItem<V> = { id: V; label: string };

const ITEM_H = 44;
// Texte des roues : toujours noir, plein (sans transparence). Ligne choisie en gras, autres lignes en 400.
const TEXT_COLOR = "#000000";
const WEIGHT_SELECTED = "700";
const WEIGHT_OTHER = "400";
const ROWS = 3; // lignes visibles (impair : la ligne du milieu est la sélection)

/**
 * Sélecteur « roue » vertical (Wheel Picker) : on fait défiler, la ligne au centre est choisie.
 * La première ligne « Sélectionner… » représente l'absence de choix (valeur null), pour garder la validation du formulaire.
 * Sans dépendance native : ScrollView + accrochage à la ligne la plus proche (fonctionne sur iOS, Android et web).
 */
export function WheelPicker<V extends string | number>({ label, items, value, onChange, placeholder = "Sélectionner…" }: {
  label: string; items: WheelItem<V>[]; value: V | null; onChange: (id: V | null) => void; placeholder?: string;
}) {
  const all = useMemo<WheelItem<V | null>[]>(() => [{ id: null, label: placeholder }, ...items], [items, placeholder]);
  const index = Math.max(0, all.findIndex((item) => item.id === value));
  const ref = useRef<ScrollView>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = useRef(index);

  // Place la roue sur la valeur courante (ouverture, édition d'un article, liste qui change).
  useEffect(() => {
    current.current = index;
    const t = setTimeout(() => ref.current?.scrollTo({ y: index * ITEM_H, animated: false }), 0);
    return () => clearTimeout(t);
  }, [index, all.length]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const settle = (y: number) => {
    const i = Math.min(all.length - 1, Math.max(0, Math.round(y / ITEM_H)));
    ref.current?.scrollTo({ y: i * ITEM_H, animated: true });
    if (i !== current.current) { current.current = i; onChange(all[i].id); }
  };
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => settle(y), 140); // le défilement s'est arrêté
  };

  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontWeight: "800" }}>{label}</T>
      <View style={{ height: ITEM_H * ROWS, borderWidth: 1, borderColor: B.line, backgroundColor: "#FFF", overflow: "hidden" }}>
        <View pointerEvents="none" style={{ position: "absolute", top: ITEM_H * ((ROWS - 1) / 2), left: 0, right: 0, height: ITEM_H, backgroundColor: B.goldSoft, borderTopWidth: 1, borderBottomWidth: 1, borderColor: B.gold }} />
        <ScrollView
          ref={ref}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_H}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          contentContainerStyle={{ paddingVertical: ITEM_H * ((ROWS - 1) / 2) }}
        >
          {all.map((item, i) => (
            <Pressable key={String(item.id ?? "none")} onPress={() => ref.current?.scrollTo({ y: i * ITEM_H, animated: true })}
              accessibilityRole="button" accessibilityState={{ selected: i === index }}
              style={{ height: ITEM_H, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 }}>
              <T numberOfLines={1} style={{ fontSize: fs(16), color: TEXT_COLOR, fontWeight: i === index ? WEIGHT_SELECTED : WEIGHT_OTHER }}>{item.label}</T>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}
