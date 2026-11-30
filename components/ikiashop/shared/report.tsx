import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { B } from "./brand";
import { Card, Chip, GoldButton, LabeledInput, T, kit } from "./kit";
import { trpc } from "@/lib/trpc";
import { ButtonRow } from "./button-row";
import { getApiBaseUrl } from "@/constants/api";
import { fs } from "./responsive";

/** Contact affiché dans l'app (exigé par Apple pour les apps avec contenu publié par des utilisateurs). */
export const CONTACT_EMAIL = "eliyhuwyaacub@hotmail.com";
export const openContact = (subject: string) => { void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`); };

/** Page publique de politique de confidentialité, servie par l'API (/api/privacy). Même URL à saisir dans App Store Connect. */
export const privacyUrl = () => `${getApiBaseUrl()}/api/privacy`;
export function PrivacyLink() {
  return (
    <Pressable onPress={() => { void Linking.openURL(privacyUrl()); }} accessibilityRole="link" style={{ paddingVertical: 4 }}>
      <T style={{ fontSize: fs(13), fontWeight: "700", textDecorationLine: "underline" }}>Politique de confidentialité</T>
    </Pressable>
  );
}

export const SHOP_RULES = [
  "Articles interdits : armes, munitions et explosifs, drogues, contenu sexuel, contrefaçons, faux documents.",
  "Les photos et la description doivent correspondre à l’article réellement vendu.",
  "Aucun contenu choquant, violent, haineux ou trompeur.",
  "Un article signalé peut être masqué. Une boutique qui enfreint ces règles peut être suspendue.",
];

/** Règles écrites de la boutique (liste). */
export function RulesBox() {
  return (
    <View style={{ gap: 6 }}>
      {SHOP_RULES.map((rule) => <T key={rule} style={{ fontSize: fs(13) }}>• {rule}</T>)}
    </View>
  );
}

/** Carte « Contact et signalement » pour les profils client et vendeur ; les règles ne s'affichent que pour le vendeur. */
export function ContactCard({ role }: { role: "customer" | "seller" }) {
  return (
    <Card>
      <T style={{ fontWeight: "800", marginBottom: 6 }}>Contact et signalement</T>
      <T style={{ fontSize: fs(13), marginBottom: 10 }}>Une question, ou un contenu à signaler ? Écrivez-nous : {CONTACT_EMAIL}</T>
      <GoldButton label="Écrire à l’équipe" icon="mail-outline" small onPress={() => openContact("Ikiashop – contact")} />
      <View style={{ marginTop: 10 }}><PrivacyLink /></View>
      {role === "seller" ? <View style={{ marginTop: 14 }}><T style={{ fontWeight: "800", marginBottom: 6 }}>Règles de la boutique</T><RulesBox /></View> : null}
    </Card>
  );
}

const REASONS = [
  { key: "choquant", label: "Contenu choquant" },
  { key: "illegal", label: "Article interdit ou illégal" },
  { key: "fausse_annonce", label: "Fausse annonce" },
  { key: "autre", label: "Autre" },
] as const;

/** Fenêtre « Signaler cet article » : motif + commentaire, envoyés à l'API. */
export function ReportModal({ visible, productId, onClose }: { visible: boolean; productId: number; onClose: () => void }) {
  const [reason, setReason] = useState<(typeof REASONS)[number]["key"] | "">("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const report = trpc.marketplace.reportProduct.useMutation();
  if (!visible) return null;
  const close = () => { setReason(""); setComment(""); setError(""); report.reset(); onClose(); };
  const send = () => {
    if (!reason) { setError("Choisissez un motif."); return; }
    setError("");
    report.mutate({ productId, reason, comment: comment.trim() || undefined });
  };
  return (
    <View style={kit.backdrop}>
      <View style={kit.modal}>
        {report.isSuccess ? (
          <>
            <T style={{ fontSize: fs(18), fontWeight: "800" }}>Merci pour votre signalement</T>
            <T style={{ fontSize: fs(14) }}>Nous allons examiner cet article rapidement. Contact : {CONTACT_EMAIL}</T>
            <GoldButton label="Fermer" onPress={close} />
          </>
        ) : (
          <>
            <T style={{ fontSize: fs(18), fontWeight: "800" }}>Signaler cet article</T>
            <T style={{ fontSize: fs(14) }}>Pourquoi signalez-vous cet article ?</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {REASONS.map((item) => <Chip key={item.key} label={item.label} on={reason === item.key} onPress={() => setReason(item.key)} />)}
            </View>
            <LabeledInput label="Précisions (facultatif)" value={comment} onChangeText={setComment} multiline maxLength={300} />
            {error || report.error ? <T style={{ fontWeight: "700", color: B.text }}>{error || "Envoi impossible, réessayez dans un instant."}</T> : null}
            <ButtonRow
              primary={<GoldButton label={report.isPending ? "Envoi…" : "Envoyer"} icon="flag" onPress={send} disabled={report.isPending} />}
              secondary={<GoldButton label="Annuler" onPress={close} outline />} />
          </>
        )}
      </View>
    </View>
  );
}
