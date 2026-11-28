import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { Text, ButtonText, Icon, PrimaryButton, GhostButton, Field, ScreenHeader, AppFrame, errorText } from "../shared";
import { C, s } from "../shared";
import type { Screen } from "../shared";
import { trpc } from "@/lib/trpc";

export function LoginScreen({ navigate, onLogin }: { navigate: (screen: Screen) => void; onLogin: (result: unknown) => void }) {
  const [commercialNumber, setCommercialNumber] = useState(""); const [password, setPassword] = useState(""); const [message, setMessage] = useState("");
  const login = trpc.marketplace.customerLogin.useMutation();
  const submit = () => { if (!commercialNumber.trim() || !password) { setMessage("Renseignez votre numéro et votre mot de passe."); return; } setMessage("Connexion en cours…"); login.mutate({ phone: commercialNumber.trim(), password }, { onSuccess: onLogin, onError: (error) => setMessage(errorText(error.message)) }); };
  return <AppFrame><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.flex}><ScrollView contentContainerStyle={s.formScroll} keyboardShouldPersistTaps="handled"><ScreenHeader title="Content de vous revoir" eyebrow="COMPTE CLIENT" onBack={() => navigate("visitor")} /><Text style={s.formIntro}>Connectez-vous à votre compte client.</Text><Field label="Numéro de téléphone" placeholder="Téléphone, ou nom d’utilisateur" value={commercialNumber} onChangeText={setCommercialNumber} icon="badge" /><Field label="Mot de passe" placeholder="Votre mot de passe" value={password} onChangeText={setPassword} secureTextEntry icon="lock-outline" /><Pressable onPress={() => setMessage("Mot de passe oublié : contactez le vendeur chez qui vous avez commandé, il peut vous générer un nouveau mot de passe.")} style={({ pressed, hovered }) => [s.forgot, (pressed || hovered) && s.primaryHover]}><ButtonText style={s.forgotText}>Mot de passe oublié ?</ButtonText></Pressable><PrimaryButton label="Se connecter" onPress={submit} icon="arrow-forward" />{message ? <Text style={s.successMessage}>{message}</Text> : null}<View style={s.dividerRow}><View style={s.divider} /><Text style={s.dividerText}>ou</Text><View style={s.divider} /></View><GhostButton label="Créer un compte" onPress={() => navigate("signup")} /><View style={s.demoNote}><Icon name="info-outline" size={17} color={C.saffronDark} /><Text style={s.demoNoteText}>Vos identifiants sont vérifiés par le serveur Ikiashop.</Text></View></ScrollView></KeyboardAvoidingView></AppFrame>;
}
