import { useState } from "react";
import { ButtonRow } from "../shared/button-row";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { Text, PrimaryButton, GhostButton, Field, ScreenHeader, AppFrame, errorText } from "../shared";
import { s } from "../shared";
import type { Screen } from "../shared";
import { trpc } from "@/lib/trpc";

/** Création volontaire d'un compte client : écrit dans la table `users` via marketplace.register. */
import { PrivacyLink } from "../shared/report";
export function SignupScreen({ navigate, onSignup }: { navigate: (screen: Screen) => void; onSignup: (result: unknown) => void }) {
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState(""); const [address, setAddress] = useState(""); const [message, setMessage] = useState("");
  const register = trpc.marketplace.register.useMutation();
  const submit = () => {
    if (name.trim().length < 2) return setMessage("Indiquez votre nom.");
    if (phone.replace(/\D/g, "").length < 6) return setMessage("Indiquez un numéro de téléphone valide.");
    if (password.length < 8) return setMessage("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confirm) return setMessage("Les deux mots de passe ne correspondent pas.");
    setMessage("Création du compte…");
    register.mutate({ name: name.trim(), phone: phone.trim(), password, address: address.trim() || undefined }, { onSuccess: onSignup, onError: (error) => setMessage(errorText(error.message)) });
  };
  return <AppFrame><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.flex}><ScrollView contentContainerStyle={s.formScroll} keyboardShouldPersistTaps="handled">
    <ScreenHeader title="Créer un compte" eyebrow="Compte client" onBack={() => navigate("login")} />
    <Text style={s.formIntro}>Votre numéro de téléphone sera votre identifiant de connexion.</Text>
    <Field label="Nom complet" placeholder="Votre nom" value={name} onChangeText={setName} icon="person-outline" />
    <Field label="Téléphone" placeholder="+212 6 00 00 00 00" value={phone} onChangeText={setPhone} icon="phone" />
    <Field label="Adresse de livraison (facultatif)" placeholder="Votre adresse" value={address} onChangeText={setAddress} icon="location-on" />
    <Field label="Mot de passe" placeholder="8 caractères minimum" value={password} onChangeText={setPassword} secureTextEntry icon="lock-outline" />
    <Field label="Confirmer le mot de passe" placeholder="Répétez le mot de passe" value={confirm} onChangeText={setConfirm} secureTextEntry icon="lock-outline" />
    <Text style={s.formIntro}>En créant un compte, vous acceptez notre politique de confidentialité.</Text>
    <PrivacyLink />
    {message ? <Text style={s.successMessage}>{message}</Text> : null}
    <ButtonRow balanced primary={<PrimaryButton label={register.isPending ? "Création…" : "Créer mon compte"} onPress={submit} icon="arrow-forward" disabled={register.isPending} />} secondary={<GhostButton label="Se connecter" onPress={() => navigate("login")} />} />
  </ScrollView></KeyboardAvoidingView></AppFrame>;
}
