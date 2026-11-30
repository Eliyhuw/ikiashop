import type { ReactNode } from "react";
import { ButtonRow } from "./button-row";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { FText as RNText, FTextInput as TextInput } from "./fonts";
import type { TextInputProps } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { B } from "./brand";
import type { IconName } from "./types";
import { PressScale } from "./motion";
import { fs } from "./responsive";

/** Petits composants communs aux écrans client et vendeur (texte noir, boutons or, fond crème). */
export function T({ children, style, numberOfLines }: { children?: ReactNode; style?: object; numberOfLines?: number }) {
  return <RNText numberOfLines={numberOfLines} style={[{ fontFamily: B.font, color: B.text, fontSize: fs(15) }, style]}>{children}</RNText>;
}

export function PageHeader({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {eyebrow ? <T style={{ fontSize: fs(13), fontWeight: "700" }}>{eyebrow}</T> : null}
      <T style={{ fontSize: fs(28), fontWeight: "800", marginTop: 2 }}>{title}</T>
      {subtitle ? <T style={{ fontSize: fs(14), marginTop: 2 }}>{subtitle}</T> : null}
    </View>
  );
}

export function GoldButton({ label, onPress, icon, disabled, outline, small, round }: { label: string; onPress: () => void; icon?: IconName; disabled?: boolean; outline?: boolean; small?: boolean; round?: boolean }) {
  return (
    <PressScale onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [kit.btn, small && kit.btnSmall, outline && kit.btnOutline, round && kit.btnRound, (pressed || disabled) && { opacity: disabled ? 0.5 : 0.8 }]}>
      {icon ? <MaterialIcons name={icon} size={fs(small ? 18 : 20)} color={B.text} /> : null}
      <T style={{ fontWeight: "800", fontSize: fs(small ? 13 : 14), flexShrink: 1, textAlign: "center" }}>{label}</T>
    </PressScale>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[kit.card, style]}>{children}</View>;
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [kit.chip, on && kit.chipOn, pressed && { opacity: 0.7 }]}>
      <T style={{ fontSize: fs(14), fontWeight: on ? "800" : "500" }}>{label}</T>
    </Pressable>
  );
}

export function LabeledInput({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <T style={{ fontSize: fs(13), fontWeight: "700" }}>{label}</T>
      <TextInput placeholderTextColor="rgba(0,0,0,0.45)" {...props} style={[kit.input, props.multiline && { minHeight: 90, textAlignVertical: "top" }, props.style]} />
    </View>
  );
}

export function Loading() { return <ActivityIndicator color={B.text} style={{ marginVertical: 24 }} />; }

export function Empty({ text }: { text: string }) { return <T style={{ textAlign: "center", marginVertical: 24 }}>{text}</T>; }

export function ConfirmModal({ visible, title, text, confirmLabel, busy, onConfirm, onCancel }: { visible: boolean; title: string; text: string; confirmLabel: string; busy?: boolean; onConfirm: () => void; onCancel: () => void }) {
  if (!visible) return null;
  return (
    <View style={kit.backdrop}>
      <View style={kit.modal}>
        <T style={{ fontSize: fs(19), fontWeight: "800" }}>{title}</T>
        <T style={{ fontSize: fs(14) }}>{text}</T>
        <ButtonRow
          primary={<GoldButton label={busy ? "En cours…" : confirmLabel} onPress={onConfirm} disabled={busy} icon="delete-outline" />}
          secondary={<GoldButton label="Annuler" onPress={onCancel} outline />} />
      </View>
    </View>
  );
}

export const kit = StyleSheet.create({
  btn: { flexDirection: "row", gap: 6, backgroundColor: B.gold, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, borderWidth: 1, borderColor: B.gold },
  btnSmall: { minHeight: 40, paddingHorizontal: 10 },
  btnRound: { borderRadius: 14 },
  btnOutline: { backgroundColor: "transparent" },
  card: { backgroundColor: B.card, borderWidth: 1, borderColor: B.line, padding: 14, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: B.gold, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: "transparent" },
  chipOn: { backgroundColor: B.gold },
  input: { borderWidth: 1, borderColor: B.line, backgroundColor: "#FFFFFF", paddingHorizontal: 13, paddingVertical: 11, fontSize: fs(15), fontFamily: B.font, color: B.text },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 22, zIndex: 50 },
  modal: { width: "100%", maxWidth: 420, backgroundColor: B.bg, padding: 22, gap: 12 },
});
