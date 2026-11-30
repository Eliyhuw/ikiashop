import { Pressable, StyleSheet, View } from "react-native";
import { FText as RNText } from "./fonts";
import { MaterialIcons } from "@expo/vector-icons";
import { B } from "./brand";
import { Pulse } from "./motion";
import type { IconName, Screen } from "./types";
import { fs } from "./responsive";

export type NavMode = "guest" | "customer" | "seller";
type Tab = { key: string; label: string; icon: IconName; screen: Screen };

const TABS: Record<NavMode, Tab[]> = {
  // « Accueil » est toujours le premier onglet ; les accès rapides sont juste à côté.
  guest: [
    { key: "home", label: "Accueil", icon: "home", screen: "visitor" },
    { key: "cart", label: "Panier", icon: "shopping-cart", screen: "cart" },
    { key: "profile", label: "Profil", icon: "person", screen: "profile" },
  ],
  customer: [
    { key: "home", label: "Accueil", icon: "home", screen: "customer" },
    { key: "cart", label: "Panier", icon: "shopping-cart", screen: "cart" },
    { key: "profile", label: "Profil", icon: "person", screen: "profile" },
  ],
  // Le vendeur peut aussi commander : « Accueil » le ramène au catalogue, « Tableau » à son espace.
  seller: [
    { key: "home", label: "Accueil", icon: "home", screen: "visitor" },
    { key: "dash", label: "Tableau", icon: "dashboard", screen: "dashboard" },
    { key: "articles", label: "Articles", icon: "inventory-2", screen: "sellerArticles" },
    { key: "orders", label: "Commandes", icon: "receipt-long", screen: "orders" },
    { key: "profile", label: "Profil", icon: "person", screen: "sellerProfile" },
  ],
};

/** Barre d'onglets : boutons bleu nuit (survol et onglet actif en sable, texte noir dessus), icônes et textes blancs sur le bleu pour rester lisibles. */
export function AppTabBar({ mode, active, navigate, cartCount = 0 }: { mode: NavMode; active: string; navigate: (screen: Screen) => void; cartCount?: number }) {
  return (
    <View style={st.bar} accessibilityRole="tablist">
      {TABS[mode].map((tab) => {
        const on = tab.key === active;
        return (
          <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label}
            onPress={() => navigate(tab.screen)} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.item, (on || pressed || hovered) && st.itemOn]}>
            <View>
              <MaterialIcons name={tab.icon} size={22} color={on ? B.text : B.onNavy} />
              {tab.key === "cart" && cartCount > 0 ? <Pulse trigger={cartCount} style={st.badge}><RNText style={st.badgeText}>{cartCount > 9 ? "9+" : cartCount}</RNText></Pulse> : null}
            </View>
            <RNText style={[st.label, on && st.labelOn]} numberOfLines={1}>{tab.label}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

type BtnState = { pressed: boolean; hovered?: boolean };
const hoverable = (base: object[]) => ({ pressed, hovered }: BtnState) => [...base, (pressed || hovered) && st.btnHover];

/** Bloc fixe de la page d'accueil visiteur (au-dessus de la barre d'onglets) : créer un compte, se connecter, espace vendeur. */
export function GuestBanner({ navigate }: { navigate: (screen: Screen) => void }) {
  return (
    <View style={st.banner}>
      <RNText style={st.bannerTitle}>Envie de garder vos commandes sous la main ?</RNText>
      <View style={st.bannerRow}>
        <Pressable onPress={() => navigate("signup")} style={hoverable([st.btn, st.btnWide])} accessibilityRole="button">
          {({ pressed, hovered }: BtnState) => <RNText style={[st.btnText, (pressed || hovered) && st.btnTextHover]}>Créer un compte</RNText>}
        </Pressable>
        <Pressable onPress={() => navigate("login")} style={hoverable([st.btn, st.btnWide])} accessibilityRole="button">
          {({ pressed, hovered }: BtnState) => <RNText style={[st.btnText, (pressed || hovered) && st.btnTextHover]}>Se connecter</RNText>}
        </Pressable>
        <Pressable onPress={() => navigate("sellerLogin")} style={hoverable([st.btn, st.btnIcon])} accessibilityRole="button" accessibilityLabel="Espace vendeur">
          {({ pressed, hovered }: BtnState) => <MaterialIcons name="storefront" size={20} color={pressed || hovered ? B.text : B.onNavy} />}
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: B.card, borderTopWidth: 1, borderTopColor: B.line, paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8, gap: 6 },
  item: { flex: 1, minHeight: 48, backgroundColor: B.navy, alignItems: "center", justifyContent: "center", gap: 1, paddingVertical: 4 },
  itemOn: { backgroundColor: B.navyHover },
  label: { fontFamily: B.font, fontSize: fs(11), color: B.onNavy, fontWeight: "500" },
  labelOn: { fontWeight: "800", color: B.text },
  badge: { position: "absolute", top: -6, right: -10, minWidth: 18, height: 18, backgroundColor: B.navyHover, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { fontFamily: B.font, color: B.text, fontSize: fs(11), fontWeight: "800" },
  banner: { backgroundColor: B.bg, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, gap: 8, borderTopWidth: 1, borderTopColor: B.line },
  bannerTitle: { fontFamily: B.font, fontSize: fs(14), fontWeight: "700", color: B.text },
  bannerRow: { flexDirection: "row", gap: 8 },
  btn: { backgroundColor: B.navy, minHeight: 42, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  btnHover: { backgroundColor: B.navyHover },
  btnWide: { flex: 1 },
  btnIcon: { width: 46 },
  btnText: { fontFamily: B.font, fontSize: fs(13), fontWeight: "700", color: B.onNavy },
  btnTextHover: { color: B.text },
});
