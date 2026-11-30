import { useState } from "react";
import { ScrollView, View } from "react-native";
import { FTextInput as TextInput } from "../shared/fonts";
import { AppFrame, OrderGroupCard, isActiveOrder } from "../shared";
import type { OrderGroup, Screen } from "../shared";
import { B } from "../shared/brand";
import { Chip, Empty, GoldButton, Loading, PageHeader, T, kit } from "../shared/kit";
import { fs } from "../shared/responsive";

const FILTERS = ["Toutes", "En attente", "En cours", "Terminées"] as const;

export function OrdersScreen({ navigate, orders, loading, errorMessage, busy, onStatusChange, onRefresh }: {
  navigate: (screen: Screen) => void; orders: OrderGroup[]; loading: boolean; errorMessage?: string; busy: boolean;
  onStatusChange: (code: string, status: string) => void; onRefresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Toutes");
  const matches = (order: OrderGroup) => {
    if (filter === "En attente" && order.status !== "en attente") return false;
    if (filter === "En cours" && !(isActiveOrder(order) && order.status !== "en attente")) return false;
    if (filter === "Terminées" && isActiveOrder(order)) return false;
    return `${order.code} ${order.customerName ?? ""} ${order.customerPhone ?? ""}`.toLowerCase().includes(search.toLowerCase());
  };
  const visible = orders.filter(matches);
  const pending = orders.filter((order) => order.status === "en attente").length;
  return (
    <AppFrame>
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <PageHeader eyebrow="Suivi en temps réel" title="Commandes" subtitle={`${pending} à confirmer · ${orders.length} au total`} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {FILTERS.map((item) => <Chip key={item} label={item} on={filter === item} onPress={() => setFilter(item)} />)}
        </View>
        <TextInput value={search} onChangeText={setSearch} placeholder="Code, client ou téléphone" placeholderTextColor="rgba(0,0,0,0.45)" style={[kit.input, { marginBottom: 14 }]} />
        {loading ? <Loading /> : null}
        {errorMessage ? <Empty text={errorMessage} /> : null}
        {visible.map((order) => <OrderGroupCard key={order.code} order={order} mode="seller" busy={busy} onStatusChange={onStatusChange} />)}
        {!loading && !errorMessage && visible.length === 0 ? <Empty text="Aucune commande dans ce filtre." /> : null}
        <GoldButton label="Actualiser" icon="refresh" small outline onPress={onRefresh} />
        <T style={{ textAlign: "center", fontSize: fs(12), marginTop: 8 }}>Actualisation automatique toutes les 15 s</T>
        <View style={{ height: 8 }} />
      </ScrollView>
    </AppFrame>
  );
}
