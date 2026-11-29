import { useEffect, useState } from "react";
import { Image, ScrollView, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { AppFrame, DeleteAccountModal, errorText } from "../shared";
import type { Screen, SellerProfileData } from "../shared";
import { B } from "../shared/brand";
import { Card, Empty, GoldButton, LabeledInput, Loading, PageHeader, T } from "../shared/kit";
import { ContactCard } from "../shared/report";
import { SegmentedTabs } from "../shared/segmented-tabs";
import { trpc } from "@/lib/trpc";

const Row = ({ label, value }: { label: string; value?: string | number | null }) => value !== null && value !== undefined && String(value).trim() !== "" ? (
  <View style={{ marginBottom: 8 }}><T style={{ fontSize: 12, fontWeight: "800" }}>{label.toUpperCase()}</T><T>{String(value)}</T></View>
) : null;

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
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <PageHeader eyebrow="Espace vendeur" title="Profil de la boutique" />
        <SegmentedTabs items={[{ id: "boutique", label: "Boutique" }, { id: "aide", label: "Aide" }, { id: "compte", label: "Compte" }]} value={tab} onChange={setTab} />
        {tab === "boutique" ? <>
        {profile.isLoading ? <Loading /> : null}
        {profile.error ? <Empty text={errorText(profile.error.message)} /> : null}
        {data && !editing ? <>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 }}>
              <View style={{ width: 64, height: 64, backgroundColor: B.gold, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {data.logoUrl ? <Image source={{ uri: data.logoUrl }} style={{ width: 64, height: 64 }} resizeMode="cover" /> : <T style={{ fontSize: 26, fontWeight: "800" }}>{initial}</T>}
              </View>
              <View style={{ flex: 1 }}><T style={{ fontSize: 20, fontWeight: "800" }}>{data.name ?? "Ma boutique"}</T>{data.username ? <T style={{ fontSize: 13 }}>Identifiant : {data.username}</T> : null}</View>
            </View>
            <Row label="Téléphone" value={data.phone} /><Row label="WhatsApp / Telegram" value={data.phone1} /><Row label="Adresse" value={data.address} />
            <Row label="Frais de livraison" value={data.deliveryFee != null ? `${data.deliveryFee} DHS` : null} /><Row label="Présentation" value={data.detail} />
          </Card>
          {photoError || savePhoto.error ? <T style={{ fontWeight: "700", marginBottom: 8 }}>{photoError || errorText(savePhoto.error!.message)}</T> : null}
          <GoldButton label={savePhoto.isPending ? "Envoi de la photo…" : "Changer la photo"} icon="photo-camera" onPress={pickPhoto} disabled={savePhoto.isPending} outline />
          <View style={{ height: 10 }} />
          <GoldButton label="Modifier le profil" icon="edit" onPress={() => { save.reset(); setFormError(""); setEditing(true); }} />
        </> : null}
        {data && editing ? <View style={{ gap: 12 }}>
          <LabeledInput label="Nom de la boutique *" value={name} onChangeText={setName} />
          <LabeledInput label="Téléphone *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <LabeledInput label="WhatsApp / Telegram" value={phone1} onChangeText={setPhone1} keyboardType="phone-pad" />
          <LabeledInput label="Adresse" value={address} onChangeText={setAddress} />
          <LabeledInput label="Frais de livraison (DHS)" value={fee} onChangeText={setFee} keyboardType="numeric" />
          <LabeledInput label="Présentation de la boutique" value={detail} onChangeText={setDetail} multiline />
          {formError || save.error ? <T style={{ fontWeight: "700" }}>{formError || errorText(save.error!.message)}</T> : null}
          <GoldButton label={save.isPending ? "Enregistrement…" : "Enregistrer"} icon="check" onPress={submit} disabled={save.isPending} />
          <GoldButton label="Annuler" onPress={() => setEditing(false)} outline />
        </View> : null}
        </> : null}
        {tab === "aide" ? <ContactCard role="seller" /> : null}
        {tab === "compte" ? <>
          <GoldButton label="Se déconnecter" icon="logout" onPress={onLogout} outline />
          <View style={{ height: 10 }} />
          <GoldButton label="Supprimer mon compte" icon="delete-outline" onPress={() => { deleteAccount.reset(); setDeleteOpen(true); }} outline />
          <T style={{ fontSize: 12, marginTop: 8 }}>La suppression est définitive. Vos articles sont retirés du catalogue.</T>
        </> : null}
        <DeleteAccountModal visible={deleteOpen} onClose={() => setDeleteOpen(false)} busy={deleteAccount.isPending}
          text="Cette action est définitive : votre compte vendeur est supprimé et vos articles disparaissent du catalogue. Les commandes déjà passées restent dans l’historique des clients, sans vos informations personnelles. Vos commandes en cours doivent d’abord être terminées."
          error={deleteAccount.error ? errorText(deleteAccount.error.message) : undefined}
          onSubmit={(password) => deleteAccount.mutate({ password })} />
      </ScrollView>
    </AppFrame>
  );
}
