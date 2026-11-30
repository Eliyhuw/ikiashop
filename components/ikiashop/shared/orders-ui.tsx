import { useState } from "react";
import { ButtonRow } from "./button-row";
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from "react-native";
import { FText as RNText, FTextInput as TextInput } from "./fonts";
import type { TextProps } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { B } from "./brand";
import { money } from "./helpers";
import { trpc } from "@/lib/trpc";
import type { CustomerInfo, NewCredentials, OrderGroup } from "./types";
import { fs } from "./responsive";

// Texte avec couleur libre (le composant Text de ui.tsx force le noir).
function T({ style, ...props }: TextProps) {
  return <RNText {...props} style={[{ fontFamily: "SFProDisplay-Regular", color: B.text }, style]} />;
}

export const FINISHED_STATUSES = ["livrée", "annulée"];
export const isActiveOrder = (order: { status: string }) => !FINISHED_STATUSES.includes(order.status);

/** Étapes que le vendeur peut proposer. À garder identique à NEXT_STATUSES de server/legacy-db.ts (le serveur refuse tout autre passage). */
export const NEXT_STATUSES: Record<string, string[]> = {
  "en attente": ["confirmée", "annulée"],
  "confirmée": ["en préparation", "annulée"],
  "en préparation": ["prête", "annulée"],
  "prête": ["livrée", "annulée"],
  "livrée": [],
  "annulée": [],
};

const STATUS_COLORS: Record<string, { bg: string; fg: string }> = {
  "en attente": { bg: "#F7E1A9", fg: "#000000" },
  "confirmée": { bg: "#DCE7F7", fg: "#000000" },
  "en préparation": { bg: "#E7DCF3", fg: "#000000" },
  "prête": { bg: "#CFE8D6", fg: "#000000" },
  "livrée": { bg: "#CFE8D6", fg: "#000000" },
  "annulée": { bg: "#F3D2CB", fg: "#000000" },
};

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function isToday(value: Date | string) {
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}

/** Les erreurs de validation zod arrivent sous forme de JSON : on n'affiche que le premier message lisible. */
export function errorText(message: string) {
  try {
    const issues = JSON.parse(message);
    if (Array.isArray(issues) && issues[0]?.message) return String(issues[0].message);
  } catch { /* message déjà lisible */ }
  if (/No procedure found/i.test(message)) return "Le serveur n’est pas à jour (route introuvable). Redéployez l’API puis relancez l’app.";
  return message;
}

export function StatusPill({ status }: { status: string }) {
  const colors = STATUS_COLORS[status] ?? { bg: "#EEE7DA", fg: B.text };
  return <View style={[st.pill, { backgroundColor: colors.bg }]}><T style={[st.pillText, { color: colors.fg }]}>{status}</T></View>;
}

export function OrderGroupCard({ order, mode, onStatusChange, busy }: {
  order: OrderGroup;
  mode: "customer" | "seller";
  onStatusChange?: (code: string, status: string) => void;
  busy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [resetResult, setResetResult] = useState<NewCredentials | null>(null);
  const utils = trpc.useUtils();
  const cancel = trpc.marketplace.cancelOrder.useMutation({
    onSuccess: () => { setConfirmCancel(false); void utils.marketplace.customerOrders.invalidate(); void utils.marketplace.products.invalidate(); },
  });
  const reset = trpc.marketplace.resetCustomerPassword.useMutation({
    onSuccess: (result) => setResetResult({ login: result.login, password: result.password, email: "" }),
  });
  const next = NEXT_STATUSES[order.status] ?? [];
  return (
    <View style={st.card}>
      <View style={st.row}>
        <View style={{ flex: 1 }}>
          <T style={st.code}>#{order.code}</T>
          <T style={st.meta}>{formatDate(order.orderDate)}{mode === "customer" && order.sellerName ? ` · ${order.sellerName}` : ""}</T>
        </View>
        <StatusPill status={order.status} />
      </View>

      {mode === "seller" ? (
        <View style={st.customerBox}>
          <T style={st.customerName}>{order.customerName ?? "Client"}</T>
          {order.customerPhone ? <T style={st.meta}>{order.customerPhone}</T> : null}
          {order.customerAddress ? <T style={st.meta}>{order.customerAddress}</T> : null}
        </View>
      ) : null}

      <View style={st.lines}>
        {order.lines.map((line) => (
          <View key={line.id} style={st.lineRow}>
            <T style={st.lineName} numberOfLines={1}>{line.quantity} × {line.productName}</T>
            <T style={st.lineName}>{money(line.unitPrice * line.quantity)}</T>
          </View>
        ))}
        {order.shippingFee > 0 ? (
          <View style={st.lineRow}>
            <T style={st.lineName}>Livraison</T>
            <T style={st.lineName}>{money(order.shippingFee)}</T>
          </View>
        ) : null}
        <View style={[st.lineRow, st.totalRow]}>
          <T style={st.total}>Total à payer à la livraison</T>
          <T style={st.total}>{money(order.total)}</T>
        </View>
      </View>

      {mode === "seller" && next.length ? (
        <View style={st.actions}>
          {(() => {
            const button = (status: string) => (
              <Pressable key={status} disabled={busy} onPress={() => onStatusChange?.(order.code, status)}
                style={[st.actionBtn, status === "annulée" && st.actionDanger, busy && { opacity: 0.5 }]}>
                <T style={[st.actionText, status === "annulée" && { color: "#8A2F1F" }]}>{status === "annulée" ? "Annuler" : `Passer à « ${status} »`}</T>
              </Pressable>
            );
            const forward = next.filter((status) => status !== "annulée");
            // Avancer + Annuler : sur une même ligne, comme « Modifier / Supprimer ».
            if (forward.length === 1 && next.includes("annulée")) {
              return <View style={{ width: "100%" }}><ButtonRow balanced primary={button(forward[0])} secondary={button("annulée")} /></View>;
            }
            return next.map(button);
          })()}
        </View>
      ) : null}

      {mode === "seller" && order.customerId ? (
        <Pressable disabled={reset.isPending} onPress={() => reset.mutate({ code: order.code })} style={st.historyToggle}>
          <MaterialIcons name="lock-reset" size={18} color={B.text} />
          <T style={st.meta}>{reset.isPending ? "Génération…" : "Client : mot de passe oublié ? Générer un nouveau mot de passe"}</T>
        </Pressable>
      ) : null}
      {reset.error ? <T style={st.error}>{errorText(reset.error.message)}</T> : null}

      {mode === "customer" && order.status === "en attente" ? (
        confirmCancel ? (
          <View style={st.actions}>
            <View style={{ width: "100%" }}>
              <ButtonRow balanced
                primary={<Pressable disabled={cancel.isPending} onPress={() => cancel.mutate({ code: order.code, sellerId: order.sellerId })} style={[st.actionBtn, st.actionDanger, cancel.isPending && { opacity: 0.5 }]}>
                  <T style={[st.actionText, { color: "#8A2F1F" }]}>{cancel.isPending ? "Annulation…" : "Oui, annuler"}</T>
                </Pressable>}
                secondary={<Pressable onPress={() => setConfirmCancel(false)} style={st.secondary}><T style={st.secondaryText}>Garder</T></Pressable>} />
            </View>
          </View>
        ) : (
          <View style={st.actions}>
            <Pressable onPress={() => setConfirmCancel(true)} style={[st.actionBtn, st.actionDanger]}><T style={[st.actionText, { color: "#8A2F1F" }]}>Annuler la commande</T></Pressable>
          </View>
        )
      ) : null}
      {cancel.error ? <T style={st.error}>{errorText(cancel.error.message)}</T> : null}

      <Pressable onPress={() => setOpen((v) => !v)} style={st.historyToggle}>
        <MaterialIcons name={open ? "expand-less" : "expand-more"} size={18} color={B.text} />
        <T style={st.meta}>{open ? "Masquer le suivi" : "Voir le suivi"}</T>
      </Pressable>
      {open ? (
        <View style={st.timeline}>
          {order.history.length === 0 ? <T style={st.meta}>Aucun événement.</T> : order.history.map((h, i) => (
            <View key={`${h.status}-${i}`} style={st.timelineRow}>
              <View style={[st.dot, i === order.history.length - 1 && { backgroundColor: B.gold }]} />
              <T style={st.timelineText}><T style={{ fontWeight: "700" }}>{h.status}</T> · {formatDate(h.date)}</T>
            </View>
          ))}
        </View>
      ) : null}
      <CredentialsModal
        credentials={resetResult}
        onClose={() => setResetResult(null)}
        title="Nouveau mot de passe généré"
        text={`Transmettez ces identifiants à ${order.customerName ?? "votre client"} (téléphone, SMS ou WhatsApp). L’ancien mot de passe ne fonctionne plus.`}
        warning="Notez-le maintenant : il ne s’affichera plus. Le client pourra le changer depuis son profil."
        buttonLabel="J’ai transmis le mot de passe"
      />
    </View>
  );
}

/** Popin affichée une seule fois, à la création automatique du compte. */
export function CredentialsModal({ credentials, onClose, title = "Votre compte Ikiashop est prêt", text = "Nous l’avons créé automatiquement avec votre commande. Gardez ces identifiants pour suivre vos commandes.", warning = "Notez-le maintenant : ce mot de passe ne s’affichera plus. Vous pourrez le changer depuis votre profil.", buttonLabel = "J’ai noté mes identifiants" }: {
  credentials: NewCredentials | null; onClose: () => void; title?: string; text?: string; warning?: string; buttonLabel?: string;
}) {
  return (
    <Modal visible={Boolean(credentials)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={st.backdrop}>
        <View style={st.modal}>
          <View style={st.modalIcon}><MaterialIcons name="verified-user" size={28} color={B.text} /></View>
          <T style={st.modalTitle}>{title}</T>
          <T style={st.modalText}>{text}</T>
          <View style={st.credBox}>
            <T style={st.credLabel}>IDENTIFIANT (TÉLÉPHONE)</T>
            <T selectable style={st.credValue}>{credentials?.login}</T>
            <T style={[st.credLabel, { marginTop: 12 }]}>MOT DE PASSE</T>
            <T selectable style={[st.credValue, st.mono]}>{credentials?.password}</T>
            {credentials?.email ? (<><T style={[st.credLabel, { marginTop: 12 }]}>NOM D’UTILISATEUR SUR LE SITE WEB</T><T selectable style={st.credValueSmall}>{credentials.email}</T></>) : null}
          </View>
          <View style={st.warning}>
            <MaterialIcons name="info-outline" size={17} color={B.text} />
            <T style={st.warningText}>{warning}</T>
          </View>
          <Pressable onPress={onClose} style={st.primary}><T style={st.primaryText}>{buttonLabel}</T></Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function ChangePasswordModal({ visible, onClose, onSubmit, busy, error, success }: {
  visible: boolean; onClose: () => void; onSubmit: (current: string, next: string) => void; busy?: boolean; error?: string; success?: boolean;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && next !== confirm;
  const canSubmit = current.length > 0 && next.length >= 8 && next === confirm && !busy;
  const close = () => { setCurrent(""); setNext(""); setConfirm(""); onClose(); };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={st.backdrop}>
        <View style={st.modal}>
          <T style={st.modalTitle}>Changer mon mot de passe</T>
          <TextInput value={current} onChangeText={setCurrent} placeholder="Mot de passe actuel" secureTextEntry autoCapitalize="none" style={st.input} placeholderTextColor="rgba(0,0,0,0.5)" />
          <TextInput value={next} onChangeText={setNext} placeholder="Nouveau mot de passe (8 caractères min.)" secureTextEntry autoCapitalize="none" style={st.input} placeholderTextColor="rgba(0,0,0,0.5)" />
          <TextInput value={confirm} onChangeText={setConfirm} placeholder="Confirmer le nouveau mot de passe" secureTextEntry autoCapitalize="none" style={st.input} placeholderTextColor="rgba(0,0,0,0.5)" />
          {mismatch ? <T style={st.error}>Les deux mots de passe ne correspondent pas.</T> : null}
          {error ? <T style={st.error}>{error}</T> : null}
          {success ? <T style={st.success}>Mot de passe modifié.</T> : null}
          <ButtonRow
            primary={<Pressable disabled={!canSubmit} onPress={() => onSubmit(current, next)} style={[st.primary, !canSubmit && { opacity: 0.5 }]}>
              {busy ? <ActivityIndicator color="#fff" /> : <T style={st.primaryText}>Enregistrer</T>}
            </Pressable>}
            secondary={<Pressable onPress={close} style={st.secondary}><T style={st.secondaryText}>Fermer</T></Pressable>} />
        </View>
      </View>
    </Modal>
  );
}

function EditProfileForm({ customer, onClose, onSubmit, busy, error }: {
  customer: CustomerInfo; onClose: () => void; busy?: boolean; error?: string;
  onSubmit: (data: { name: string; phone: string; email: string; address: string; city: string }) => void;
}) {
  const [name, setName] = useState(customer.name ?? "");
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [email, setEmail] = useState(customer.email ?? "");
  const [address, setAddress] = useState(customer.address ?? "");
  const [city, setCity] = useState(customer.city ?? "");
  const [localError, setLocalError] = useState("");
  const submit = () => {
    if (name.trim().length < 2) return setLocalError("Indiquez votre nom.");
    if (phone.replace(/\D/g, "").length < 6) return setLocalError("Indiquez un numéro de téléphone valide.");
    setLocalError("");
    onSubmit({ name: name.trim(), phone: phone.trim(), email: email.trim(), address: address.trim(), city: city.trim() });
  };
  const field = (label: string, value: string, set: (v: string) => void, placeholder: string, keyboardType?: "phone-pad") => (
    <View>
      <T style={st.credLabel}>{label}</T>
      <TextInput value={value} onChangeText={set} placeholder={placeholder} autoCapitalize="none" keyboardType={keyboardType} style={[st.input, { marginTop: 4 }]} placeholderTextColor="rgba(0,0,0,0.5)" />
    </View>
  );
  return (
    <View style={st.modal}>
      <T style={st.modalTitle}>Modifier mon profil</T>
      {field("NOM COMPLET", name, setName, "Votre nom")}
      {field("TÉLÉPHONE (IDENTIFIANT DE CONNEXION)", phone, setPhone, "+212 6 00 00 00 00", "phone-pad")}
      {field("EMAIL OU NOM D’UTILISATEUR", email, setEmail, "Email ou nom")}
      {field("ADRESSE DE LIVRAISON", address, setAddress, "Votre adresse")}
      {field("VILLE", city, setCity, "Votre ville")}
      {localError || error ? <T style={st.error}>{localError || error}</T> : null}
      <ButtonRow
        primary={<Pressable disabled={busy} onPress={submit} style={[st.primary, busy && { opacity: 0.5 }]}>
          {busy ? <ActivityIndicator color="#fff" /> : <T style={st.primaryText}>Enregistrer</T>}
        </Pressable>}
        secondary={<Pressable onPress={onClose} style={st.secondary}><T style={st.secondaryText}>Fermer</T></Pressable>} />
    </View>
  );
}

/** Modification du profil client (nom, téléphone, email/nom d'utilisateur, adresse, ville). */
export function EditProfileModal(props: {
  visible: boolean; customer: CustomerInfo; onClose: () => void; busy?: boolean; error?: string;
  onSubmit: (data: { name: string; phone: string; email: string; address: string; city: string }) => void;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      <View style={st.backdrop}>{props.visible ? <EditProfileForm {...props} /> : null}</View>
    </Modal>
  );
}

/** Suppression du compte : demande le mot de passe. */
export function DeleteAccountModal({ visible, onClose, onSubmit, busy, error, text }: {
  visible: boolean; onClose: () => void; onSubmit: (password: string) => void; busy?: boolean; error?: string; text?: string;
}) {
  const [password, setPassword] = useState("");
  const close = () => { setPassword(""); onClose(); };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={st.backdrop}>
        <View style={st.modal}>
          <T style={st.modalTitle}>Supprimer mon compte</T>
          <T style={st.modalText}>{text ?? "Cette action est définitive : votre profil sera effacé. Vos commandes en cours doivent d’abord être terminées ou annulées."}</T>
          <TextInput value={password} onChangeText={setPassword} placeholder="Votre mot de passe" secureTextEntry autoCapitalize="none" style={st.input} placeholderTextColor="rgba(0,0,0,0.5)" />
          {error ? <T style={st.error}>{error}</T> : null}
          <ButtonRow
            primary={<Pressable disabled={!password || busy} onPress={() => onSubmit(password)} style={[st.primary, { backgroundColor: "#8A2F1F" }, (!password || busy) && { opacity: 0.5 }]}>
              {busy ? <ActivityIndicator color="#fff" /> : <T style={st.primaryText}>Supprimer</T>}
            </Pressable>}
            secondary={<Pressable onPress={close} style={st.secondary}><T style={st.secondaryText}>Annuler</T></Pressable>} />
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: B.card, borderWidth: 1, borderColor: B.line, padding: 14, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  code: { fontSize: fs(15), fontWeight: "800" },
  meta: { fontSize: fs(13), color: B.text, lineHeight: fs(18) },
  pill: { paddingHorizontal: 11, paddingVertical: 5 },
  pillText: { fontSize: fs(12), fontWeight: "800" },
  customerBox: { backgroundColor: B.bg, padding: 10, marginTop: 10, gap: 2 },
  customerName: { fontSize: fs(14), fontWeight: "700" },
  lines: { marginTop: 10, gap: 5 },
  lineRow: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  lineName: { fontSize: fs(13), flexShrink: 1 },
  totalRow: { borderTopWidth: 1, borderTopColor: B.line, paddingTop: 7, marginTop: 3 },
  total: { fontSize: fs(14), fontWeight: "800" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  actionBtn: { backgroundColor: B.gold, paddingHorizontal: 12, paddingVertical: 9 },
  actionDanger: { backgroundColor: B.goldSoft, borderWidth: 1, borderColor: B.gold },
  actionText: { color: B.text, fontSize: fs(13), fontWeight: "700" },
  historyToggle: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 10 },
  timeline: { marginTop: 6, gap: 6, paddingLeft: 4 },
  timelineRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, backgroundColor: B.line },
  timelineText: { fontSize: fs(13), color: B.text },
  backdrop: { flex: 1, backgroundColor: "rgba(41,39,34,0.55)", alignItems: "center", justifyContent: "center", padding: 22 },
  modal: { width: "100%", maxWidth: 420, backgroundColor: B.card, padding: 22, gap: 10 },
  modalIcon: { width: 52, height: 52, backgroundColor: B.goldSoft, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  modalTitle: { fontSize: fs(19), fontWeight: "800", textAlign: "center" },
  modalText: { fontSize: fs(14), color: B.text, textAlign: "center", lineHeight: fs(20) },
  credBox: { backgroundColor: B.bg, padding: 14, marginTop: 4 },
  credLabel: { fontSize: fs(11), fontWeight: "800", color: B.text, letterSpacing: 0.6 },
  credValue: { fontSize: fs(20), fontWeight: "800", marginTop: 3 },
  credValueSmall: { fontSize: fs(15), fontWeight: "700", marginTop: 3 },
  mono: { letterSpacing: 2 },
  warning: { flexDirection: "row", gap: 8, backgroundColor: B.goldSoft, padding: 11, alignItems: "flex-start" },
  warningText: { flex: 1, fontSize: fs(13), color: B.text, lineHeight: fs(18) },
  primary: { backgroundColor: B.gold, paddingVertical: 14, alignItems: "center", marginTop: 4 },
  primaryText: { color: B.text, fontWeight: "800", fontSize: fs(15) },
  secondary: { paddingVertical: 14, alignItems: "center", justifyContent: "center", marginTop: 4, borderWidth: 1, borderColor: B.gold },
  secondaryText: { color: B.text, fontWeight: "700" },
  input: { borderWidth: 1, borderColor: B.line, backgroundColor: "#fff", paddingHorizontal: 13, paddingVertical: 12, fontSize: fs(15), color: B.text },
  error: { color: "#8A2F1F", fontSize: fs(13) },
  success: { color: B.text, fontSize: fs(13), fontWeight: "700" },
});
