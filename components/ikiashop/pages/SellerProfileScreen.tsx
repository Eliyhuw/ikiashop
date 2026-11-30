import { useEffect, useState } from "react";
import { View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { AppFrame, DeleteAccountModal, errorText } from "../shared";
import type { Screen, SellerProfileData } from "../shared";
import { B } from "../shared/brand";
import { Empty, GoldButton, LabeledInput, Loading, T } from "../shared/kit";
import { Breadcrumb, InfoGrid, MUTED, ProfileAvatar, ProfileCard, ProfileScaffold, ProfileSection, ProfileTitle } from "../shared/profile-ui";
import { ContactCard } from "../shared/report";
import { SegmentedTabs } from "../shared/segmented-tabs";
import { ButtonRow } from "../shared/button-row";
import { trpc } from "@/lib/trpc";
import { fs } from "../shared/responsive";

/** Profil vendeur : lecture, modification des informations de la boutique, déconnexion. */
export function SellerProfileScreen({ navigate, onLogout, onUpdated }: { navigate: (screen: Screen) => void; onLogout: () => void; onUpdated: (name: string) => void }) {
  const utils = trpc.useUtils();
  const profile = trpc.marketplace.sellerProfile.useQuery(undefined, { retry: false });
  const data = profile.data as unknown as SellerProfileData | undefined;
  const [tab, setTab] = useState<"boutique" | "aide" | "compte">("boutique");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [phone1, setPhone1] = useState("");
  const [address, setAddress] = useState(""); const [detail, setDetail] = useState(""); const [fee, setFee] = useState("");
  const [formError, setFormError] = useState("");
  useEffect(() => {
    if (!data || editing) return;
    setName(data.name ?? ""); setPhone(data.phone ?? ""); setPhone1(data.phone1 ?? ""); setAddress(data.address ?? ""); setDetail(data.detail ?? ""); setFee(data.deliveryFee != null ? String(data.deliveryFee) : "");
  }, [data, editing]);
  const save = trpc.marketplace.updateSellerProfile.useMutation({
    onSuccess: (result) => { setEditing(false); void utils.marketplace.sellerProfile.invalidate(); void utils.marketplace.sellers.invalidate(); onUpdated(String((result as unknown as SellerProfileData).name ?? name)); },
  });
  const deleteAccount = trpc.marketplace.deleteSellerAccount.useMutation({ onSuccess: () => { setDeleteOpen(false); onLogout(); } });
  const submit = () => {
    setFormError(""); save.reset();
    const feeNum = fee.trim() === "" ? 0 : Number(fee.replace(",", "."));
    if (name.trim().length < 2) return setFormError("Indiquez le nom de la boutique.");
    if (!/^[+\d][\d\s().-]{5,}$/.test(phone.trim())) return setFormError("Numéro de téléphone invalide.");
    if (!Number.isFinite(feeNum) || feeNum < 0) return setFormError("Frais de livraison invalides.");
    save.mutate({ name: name.trim(), phone: phone.trim(), phone1: phone1.trim(), address: address.trim(), detail: detail.trim(), deliveryFee: feeNum });
  };
  const [logoFailed, setLogoFailed] = useState<string | null>(null); // photo introuvable : on revient à l'initiale
  const initial = (data?.name ?? "V").trim().slice(0, 1).toUpperCase();

  // Photo de la boutique : choix dans la galerie, réduction à 800 px (JPEG) puis envoi au serveur (Cloudinary).
  const [photoError, setPhotoError] = useState("");
  const savePhoto = trpc.marketplace.updateSellerImage.useMutation({
    onSuccess: () => { void utils.marketplace.sellerProfile.invalidate(); void utils.marketplace.sellers.invalidate(); },
  });
  const pickPhoto = async () => {
    setPhotoError(""); savePhoto.reset();
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
      if (picked.canceled || !picked.assets[0]) return;
      const ctx = ImageManipulator.manipulate(picked.assets[0].uri);
      ctx.resize({ width: 800 });
      const rendered = await ctx.renderAsync();
      const out = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
      if (!out.base64) return setPhotoError("Image illisible, essayez-en une autre.");
      savePhoto.mutate({ base64: out.base64, mime: "image/jpeg" });
    } catch {
      setPhotoError("Impossible de charger cette image.");
    }
  };

  return (
    <AppFrame>
      <ProfileScaffold>
        <Breadcrumb icon="storefront" label="Espace vendeur" />
        <ProfileTitle>Profil de la boutique</ProfileTitle>
        <SegmentedTabs items={[{ id: "boutique", label: "Boutique" }, { id: "aide", label: "Aide" }, { id: "compte", label: "Compte" }]} value={tab} onChange={setTab} />
        {tab === "boutique" ? <>
        {profile.isLoading ? <Loading /> : null}
        {profile.error ? <Empty text={errorText(profile.error.message)} /> : null}
        {data && !editing ? <>
          <ProfileCard>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <ProfileAvatar uri={data.logoUrl && logoFailed !== data.logoUrl ? data.logoUrl : null} initial={initial} verified onError={() => setLogoFailed(data.logoUrl ?? null)} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <T numberOfLines={2} style={{ fontSize: fs(26), fontWeight: "800", flexShrink: 1 }}>{data.name ?? "Ma boutique"}</T>
                  <MaterialIcons name="verified" size={fs(22)} color={B.gold} />
                </View>
                {data.username ? <T style={{ fontSize: fs(14), color: MUTED, marginTop: 2 }}>Identifiant : {data.username}</T> : null}
              </View>
            </View>
            <InfoGrid cells={[
              { icon: "phone", label: "Téléphone", value: data.phone },
              { icon: "whatsapp", community: true, label: "WhatsApp / Telegram", value: data.phone1 },
              { icon: "place", label: "Adresse", value: data.address },
              { icon: "local-shipping", label: "Frais de livraison", value: data.deliveryFee != null ? `${data.deliveryFee} DHS` : null },
            ]} />
          </ProfileCard>
          <ProfileSection icon="description" title="Présentation">
            <T style={{ fontSize: fs(14) }}>{data.detail?.trim() ? data.detail : "Aucune présentation pour le moment."}</T>
          </ProfileSection>
          {photoError || savePhoto.error ? <T style={{ fontWeight: "700", marginBottom: 8 }}>{photoError || errorText(savePhoto.error!.message)}</T> : null}
          <ButtonRow balanced
            primary={<GoldButton round label="Modifier le profil" icon="edit" onPress={() => { save.reset(); setFormError(""); setEditing(true); }} />}
            secondary={<GoldButton round label={savePhoto.isPending ? "Envoi…" : "Changer la photo"} icon="photo-camera" onPress={pickPhoto} disabled={savePhoto.isPending} outline />} />
        </> : null}
        {data && editing ? <ProfileCard><View style={{ gap: 12 }}>
          <LabeledInput label="Nom de la boutique *" value={name} onChangeText={setName} />
          <LabeledInput label="Téléphone *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <LabeledInput label="WhatsApp / Telegram" value={phone1} onChangeText={setPhone1} keyboardType="phone-pad" />
          <LabeledInput label="Adresse" value={address} onChangeText={setAddress} />
          <LabeledInput label="Frais de livraison (DHS)" value={fee} onChangeText={setFee} keyboardType="numeric" />
          <LabeledInput label="Présentation de la boutique" value={detail} onChangeText={setDetail} multiline />
          {formError || save.error ? <T style={{ fontWeight: "700" }}>{formError || errorText(save.error!.message)}</T> : null}
          <ButtonRow
            primary={<GoldButton round label={save.isPending ? "Enregistrement…" : "Enregistrer"} icon="check" onPress={submit} disabled={save.isPending} />}
            secondary={<GoldButton round label="Annuler" onPress={() => setEditing(false)} outline />} />
        </View></ProfileCard> : null}
        </> : null}
        {tab === "aide" ? <ContactCard role="seller" /> : null}
        {tab === "compte" ? <>
          <ButtonRow balanced
            primary={<GoldButton round label="Se déconnecter" icon="logout" onPress={onLogout} />}
            secondary={<GoldButton round label="Supprimer mon compte" icon="delete-outline" onPress={() => { deleteAccount.reset(); setDeleteOpen(true); }} outline />} />
          <T style={{ fontSize: fs(12), marginTop: 8 }}>La suppression est définitive. Vos articles sont retirés du catalogue.</T>
        </> : null}
        <DeleteAccountModal visible={deleteOpen} onClose={() => setDeleteOpen(false)} busy={deleteAccount.isPending}
          text="Cette action est définitive : votre compte vendeur est supprimé et vos articles disparaissent du catalogue. Les commandes déjà passées restent dans l’historique des clients, sans vos informations personnelles. Vos commandes en cours doivent d’abord être terminées."
          error={deleteAccount.error ? errorText(deleteAccount.error.message) : undefined}
          onSubmit={(password) => deleteAccount.mutate({ password })} />
      </ProfileScaffold>
    </AppFrame>
  );
}
