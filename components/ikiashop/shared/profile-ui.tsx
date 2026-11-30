import type { ReactNode } from "react";
import { Image, ScrollView, View } from "react-native";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { B } from "./brand";
import { T } from "./kit";
import { fs } from "./responsive";

/**
 * Éléments communs aux pages profil (vendeur et client) :
 * fil d'Ariane, titre, carte d'identité avec avatar rond, grille d'infos à icônes, carte de section.
 */
export const MUTED = "#6B6B78";
const LINE = "#EADFC8";
type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

/** Fond crème avec une forme dorée en haut à droite, puis le défilement vertical de toute la page. */
export function ProfileScaffold({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: B.bg, overflow: "hidden" }}>
      <View pointerEvents="none" style={{ position: "absolute", top: -90, right: -70, width: 230, height: 230, borderRadius: 115, backgroundColor: "rgba(200, 161, 101, 0.16)" }} />
      <View pointerEvents="none" style={{ position: "absolute", top: -30, right: 60, width: 110, height: 110, borderRadius: 55, backgroundColor: "rgba(200, 161, 101, 0.10)" }} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </View>
  );
}

export function Breadcrumb({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
      <MaterialIcons name={icon} size={fs(28)} color={B.gold} />
      <MaterialIcons name="chevron-right" size={fs(18)} color={B.text} />
      <T style={{ fontSize: fs(13), color: MUTED }}>{label}</T>
    </View>
  );
}

export function ProfileTitle({ children }: { children: string }) {
  return <T style={{ fontSize: fs(30), fontWeight: "800", marginBottom: 14 }}>{children}</T>;
}

export function ProfileCard({ children }: { children: ReactNode }) {
  return (
    <View style={{ backgroundColor: B.card, borderWidth: 1, borderColor: LINE, borderRadius: 18, padding: 16, marginBottom: 14, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}>
      {children}
    </View>
  );
}

/** Pastille ronde dorée contenant une icône. */
export function IconBubble({ name, community, size = 40 }: { name: string; community?: boolean; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: B.goldSoft, alignItems: "center", justifyContent: "center" }}>
      {community
        ? <MaterialCommunityIcons name={name as React.ComponentProps<typeof MaterialCommunityIcons>["name"]} size={size * 0.5} color={B.text} />
        : <MaterialIcons name={name as IconName} size={size * 0.5} color={B.text} />}
    </View>
  );
}

/** Avatar rond cerclé d'or ; pastille « vérifié » en bas à droite (comptes vendeur). */
export function ProfileAvatar({ uri, initial, verified, onError }: { uri?: string | null; initial: string; verified?: boolean; onError?: () => void }) {
  const size = 84;
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: B.gold, overflow: "hidden", backgroundColor: B.gold, alignItems: "center", justifyContent: "center" }}>
        {uri
          ? <Image source={{ uri }} onError={onError} style={{ width: size, height: size }} resizeMode="cover" />
          : <T style={{ fontSize: fs(30), fontWeight: "800" }}>{initial}</T>}
      </View>
      {verified ? (
        <View style={{ position: "absolute", right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: B.gold, borderWidth: 2, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
          <MaterialIcons name="check" size={14} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

export type InfoCell = { icon: string; label: string; value?: string | number | null; community?: boolean };

/** Grille d'informations sur deux colonnes, séparée par de fins traits (icône ronde, libellé gris, valeur en gras). */
export function InfoGrid({ cells }: { cells: InfoCell[] }) {
  const rows: InfoCell[][] = [];
  for (let i = 0; i < cells.length; i += 2) rows.push(cells.slice(i, i + 2));
  return (
    <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: LINE }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", borderTopWidth: r ? 1 : 0, borderTopColor: LINE }}>
          {row.map((cell, c) => {
            const value = cell.value === null || cell.value === undefined || String(cell.value).trim() === "" ? "—" : String(cell.value);
            return (
              <View key={cell.label} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14, paddingLeft: c ? 14 : 0, paddingRight: c ? 0 : 8, borderLeftWidth: c ? 1 : 0, borderLeftColor: LINE }}>
                <IconBubble name={cell.icon} community={cell.community} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: fs(10), fontWeight: "700", color: MUTED, letterSpacing: 0.3 }} numberOfLines={2}>{cell.label.toUpperCase()}</T>
                  <T style={{ fontSize: fs(14), fontWeight: "800" }} numberOfLines={2}>{value}</T>
                </View>
              </View>
            );
          })}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}

/** Carte de section (ex. « Présentation ») : pastille d'icône + titre, puis le contenu. */
export function ProfileSection({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <ProfileCard>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 }}>
        <IconBubble name={icon} />
        <T style={{ fontSize: fs(17), fontWeight: "800" }}>{title}</T>
      </View>
      {children}
    </ProfileCard>
  );
}