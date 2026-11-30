import { useState } from "react";
import { View } from "react-native";
import { AppFrame, OrderGroupCard, ChangePasswordModal, EditProfileModal, DeleteAccountModal, isActiveOrder, errorText } from "../shared";
import type { CustomerInfo, OrderGroup, Screen } from "../shared";
import { Card, Empty, GoldButton, Loading, T } from "../shared/kit";
import { Breadcrumb, InfoGrid, MUTED, ProfileAvatar, ProfileCard, ProfileScaffold, ProfileTitle } from "../shared/profile-ui";
import { ContactCard } from "../shared/report";
import { SegmentedTabs } from "../shared/segmented-tabs";
import { ButtonRow } from "../shared/button-row";
import { trpc } from "@/lib/trpc";
import { fs } from "../shared/responsive";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";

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
        <ProfileScaffold>
          <Breadcrumb icon="person-outline" label="Espace client" />
          <ProfileTitle>Profil</ProfileTitle>
          <Card><T>Connectez-vous pour retrouver vos commandes. Un compte est créé automatiquement à votre première commande.</T></Card>
          <View style={{ height: 12 }} />
          <ButtonRow balanced
            primary={<GoldButton round label="Se connecter" icon="login" onPress={() => navigate("login")} />}
            secondary={<GoldButton round label="Créer un compte" icon="person-add" onPress={() => navigate("signup")} outline />} />
        </ProfileScaffold>
      </AppFrame>
    );
  }

  return (
    <AppFrame>
      <ProfileScaffold>
        <Breadcrumb icon="person-outline" label="Espace client" />
        <ProfileTitle>Mon profil</ProfileTitle>
        <SegmentedTabs items={[{ id: "profil", label: "Profil" }, { id: "commandes", label: "Commandes" }, { id: "aide", label: "Aide" }]} value={tab} onChange={setTab} />

        {tab === "profil" ? <>
          <ProfileCard>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <ProfileAvatar initial={initials(customer.name)} />
              <View style={{ flex: 1 }}>
                <T numberOfLines={2} style={{ fontSize: fs(26), fontWeight: "800" }}>{customer.name}</T>
                <T numberOfLines={1} style={{ fontSize: fs(14), color: MUTED, marginTop: 2 }}>{customer.email ? `Identifiant : ${customer.email}` : "Compte client"}</T>
              </View>
            </View>
            <InfoGrid cells={[
              { icon: "phone", label: "Téléphone", value: customer.phone },
              { icon: "receipt-long", label: "Commandes", value: orders.data ? all.length : null },
              { icon: "place", label: "Adresse", value: customer.address },
              { icon: "location-city", label: "Ville", value: customer.city },
            ]} />
          </ProfileCard>
          <ButtonRow balanced
            primary={<GoldButton round label="Modifier mon profil" icon="edit" onPress={() => { updateProfile.reset(); setEditOpen(true); }} />}
            secondary={<GoldButton round label="Mot de passe" icon="lock-outline" onPress={() => { setPasswordOk(false); changePassword.reset(); setPasswordOpen(true); }} outline />} />
          <View style={{ height: 12 }} />
          <ButtonRow balanced
            primary={<GoldButton round label="Se déconnecter" icon="logout" onPress={onLogout} />}
            secondary={<GoldButton round label="Supprimer mon compte" icon="delete-outline" onPress={() => { deleteAccount.reset(); setDeleteOpen(true); }} outline />} />
        </> : null}

        {tab === "commandes" ? <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <T style={{ fontSize: fs(18), fontWeight: "800" }}>Commandes en cours ({active.length})</T>
            <GoldButton round label="Actualiser" small onPress={() => void orders.refetch()} />
          </View>
          {orders.isLoading ? <Loading /> : null}
          {orders.error ? <Empty text={errorText(orders.error.message)} /> : null}
          {!orders.isLoading && !orders.error && active.length === 0 ? <Empty text="Aucune commande en cours." /> : null}
          {active.map((order) => <OrderGroupCard key={`${order.code}-${order.sellerId}`} order={order} mode="customer" />)}
          {finished.length ? <>
            <T style={{ fontSize: fs(18), fontWeight: "800", marginTop: 8, marginBottom: 10 }}>Historique</T>
            {finished.map((order) => <OrderGroupCard key={`${order.code}-${order.sellerId}`} order={order} mode="customer" />)}
          </> : null}
        </> : null}

        {tab === "aide" ? <>
          <ContactCard role="customer" />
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
      </ProfileScaffold>
    </AppFrame>
  );
}
