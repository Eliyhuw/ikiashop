import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppFrame, OrderGroupCard, ChangePasswordModal, EditProfileModal, DeleteAccountModal, isActiveOrder, errorText } from "../shared";
import type { CustomerInfo, OrderGroup, Screen } from "../shared";
import { B } from "../shared/brand";
import { Card, Empty, GoldButton, Loading, PageHeader, T } from "../shared/kit";
import { ContactCard } from "../shared/report";
import { SegmentedTabs } from "../shared/segmented-tabs";
import { trpc } from "@/lib/trpc";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";

function SettingsRow({ icon, label, onPress }: { icon: React.ComponentProps<typeof MaterialIcons>["name"]; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 38, height: 38, backgroundColor: B.gold, alignItems: "center", justifyContent: "center" }}><MaterialIcons name={icon} size={20} color={B.text} /></View>
      <T style={{ flex: 1, fontWeight: "700" }}>{label}</T>
      <MaterialIcons name="chevron-right" size={22} color={B.text} />
    </Pressable>
  );
}

export function ProfileScreen({ navigate, onLogout, customer, onCustomerUpdated, onAccountDeleted, cartCount = 0 }: {
  navigate: (screen: Screen) => void; onLogout: () => void; customer: CustomerInfo | null;
  onCustomerUpdated: (customer: CustomerInfo) => void; onAccountDeleted: () => void; cartCount?: number;
}) {
  const [tab, setTab] = useState<"profil" | "commandes" | "aide">("profil");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordOk, setPasswordOk] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const orders = trpc.marketplace.customerOrders.useQuery(undefined, { enabled: Boolean(customer), refetchInterval: 20000, retry: false });
  const changePassword = trpc.marketplace.changePassword.useMutation({ onSuccess: () => setPasswordOk(true) });
  const updateProfile = trpc.marketplace.updateProfile.useMutation({ onSuccess: (data) => { onCustomerUpdated(data as unknown as CustomerInfo); setEditOpen(false); } });
  const deleteAccount = trpc.marketplace.deleteAccount.useMutation({ onSuccess: () => { setDeleteOpen(false); onAccountDeleted(); } });
  const all = (orders.data ?? []) as unknown as OrderGroup[];
  const active = all.filter(isActiveOrder);
  const finished = all.filter((order) => !isActiveOrder(order));

  if (!customer) {
    return (
      <AppFrame>
        <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, gap: 12 }}>
          <PageHeader eyebrow="Espace client" title="Profil" />
          <Card><T>Connectez-vous pour retrouver vos commandes. Un compte est créé automatiquement à votre première commande.</T></Card>
          <GoldButton label="Se connecter" icon="login" onPress={() => navigate("login")} />
          <GoldButton label="Créer un compte" icon="person-add" onPress={() => navigate("signup")} outline />
        </ScrollView>
      </AppFrame>
    );
  }

  return (
    <AppFrame>
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <PageHeader eyebrow="Espace client" title="Mon profil" />
        <SegmentedTabs items={[{ id: "profil", label: "Profil" }, { id: "commandes", label: "Commandes" }, { id: "aide", label: "Aide" }]} value={tab} onChange={setTab} />

        {tab === "profil" ? <>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ width: 62, height: 62, backgroundColor: B.gold, alignItems: "center", justifyContent: "center" }}><T style={{ fontSize: 22, fontWeight: "800" }}>{initials(customer.name)}</T></View>
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 19, fontWeight: "800" }}>{customer.name}</T>
                <T style={{ fontSize: 14 }}>{customer.phone}</T>
                {customer.email ? <T style={{ fontSize: 13 }} numberOfLines={1}>Identifiant site : {customer.email}</T> : null}
                {customer.address ? <T style={{ fontSize: 13 }} numberOfLines={2}>{customer.address}{customer.city ? `, ${customer.city}` : ""}</T> : null}
              </View>
            </View>
          </Card>
          <Card style={{ paddingVertical: 4 }}>
            <SettingsRow icon="edit" label="Modifier mon profil" onPress={() => { updateProfile.reset(); setEditOpen(true); }} />
            <SettingsRow icon="lock-outline" label="Changer mon mot de passe" onPress={() => { setPasswordOk(false); changePassword.reset(); setPasswordOpen(true); }} />
          </Card>
          <GoldButton label="Se déconnecter" icon="logout" onPress={onLogout} outline />
        </> : null}

        {tab === "commandes" ? <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <T style={{ fontSize: 18, fontWeight: "800" }}>Commandes en cours ({active.length})</T>
            <GoldButton label="Actualiser" small onPress={() => void orders.refetch()} />
          </View>
          {orders.isLoading ? <Loading /> : null}
          {orders.error ? <Empty text={errorText(orders.error.message)} /> : null}
          {!orders.isLoading && !orders.error && active.length === 0 ? <Empty text="Aucune commande en cours." /> : null}
          {active.map((order) => <OrderGroupCard key={`${order.code}-${order.sellerId}`} order={order} mode="customer" />)}
          {finished.length ? <>
            <T style={{ fontSize: 18, fontWeight: "800", marginTop: 8, marginBottom: 10 }}>Historique</T>
            {finished.map((order) => <OrderGroupCard key={`${order.code}-${order.sellerId}`} order={order} mode="customer" />)}
          </> : null}
        </> : null}

        {tab === "aide" ? <>
          <ContactCard role="customer" />
          <Card style={{ paddingVertical: 4 }}>
            <SettingsRow icon="delete-outline" label="Supprimer mon compte" onPress={() => { deleteAccount.reset(); setDeleteOpen(true); }} />
          </Card>
        </> : null}

        <EditProfileModal visible={editOpen} customer={customer} onClose={() => setEditOpen(false)} busy={updateProfile.isPending}
          error={updateProfile.error ? errorText(updateProfile.error.message) : undefined}
          onSubmit={(data) => updateProfile.mutate({ name: data.name, phone: data.phone, email: data.email || undefined, address: data.address || undefined, city: data.city || undefined })} />
        <DeleteAccountModal visible={deleteOpen} onClose={() => setDeleteOpen(false)} busy={deleteAccount.isPending}
          error={deleteAccount.error ? errorText(deleteAccount.error.message) : undefined}
          onSubmit={(password) => deleteAccount.mutate({ password })} />
        <ChangePasswordModal visible={passwordOpen} onClose={() => setPasswordOpen(false)} busy={changePassword.isPending} success={passwordOk}
          error={changePassword.error ? errorText(changePassword.error.message) : undefined}
          onSubmit={(currentPassword, newPassword) => changePassword.mutate({ currentPassword, newPassword })} />
      </ScrollView>
    </AppFrame>
  );
}
