import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { Text, PrimaryButton, GhostButton, Field, ScreenHeader, AppFrame } from "../shared";
import { C, s } from "../shared";
import type { Screen } from "../shared";

export function SignupScreen({ navigate, onSignup }: { navigate: (screen: Screen) => void; onSignup: () => void }) {
  const [name, setName] = useState(""); const [commercialNumber, setCommercialNumber] = useState(""); const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  return <AppFrame><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.flex}><ScrollView contentContainerStyle={s.formScroll} keyboardShouldPersistTaps="handled"><ScreenHeader title="Créer votre compte" eyebrow="NOUVEAU CLIENT" onBack={() => navigate("visitor")} /><Text style={s.formIntro}>Un compte simple pour retrouver vos commandes et vos favoris.</Text><Field label="Prénom et nom" placeholder="Ex. Ethan M." value={name} onChangeText={setName} icon="person-outline" /><Field label="Numéro de téléphone" placeholder="Ex. +212 6 12 34 56 78" value={commercialNumber} onChangeText={setCommercialNumber} icon="badge" /><Field label="Téléphone" placeholder="+212 6 00 00 00 00" value={phone} onChangeText={setPhone} icon="phone" /><Field label="Mot de passe" placeholder="8 caractères minimum" value={password} onChangeText={setPassword} secureTextEntry icon="lock-outline" /><PrimaryButton label="Créer mon compte" onPress={onSignup} icon="check" /><Text style={s.terms}>En continuant, vous acceptez les conditions d’utilisation d’Ikiashop.</Text><GhostButton label="J’ai déjà un compte" onPress={() => navigate("login")} /></ScrollView></KeyboardAvoidingView></AppFrame>;
}
