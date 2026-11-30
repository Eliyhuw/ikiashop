import { ScrollView, View } from "react-native";
import { AppFrame, OrderGroupCard, isActiveOrder, isToday } from "../shared";
import type { OrderGroup, Screen } from "../shared";
import { B } from "../shared/brand";
import { Card, GoldButton, PageHeader, T } from "../shared/kit";
import { fs } from "../shared/responsive";

export function DashboardScreen({ navigate, orders, sellerName, busy, onStatusChange, onAddArticle }: {
  navigate: (screen: Screen) => void; onAddArticle: () => void; orders: OrderGroup[]; sellerName?: string; busy: boolean; onStatusChange: (code: string, status: string) => void;
}) {
  const today = orders.filter((order) => isToday(order.orderDate));
  const sales = today.filter((order) => order.status !== "annulée").reduce((sum, order) => sum + order.total, 0);
  const active = orders.filter(isActiveOrder);
  return (
    <AppFrame>
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <PageHeader eyebrow="Espace vendeur" title={`Bonjour, ${sellerName || "vendeur"}`} subtitle="Voici l’activité de votre boutique aujourd’hui." />
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
          <Card style={{ flex: 1, marginBottom: 0 }}><T style={{ fontSize: fs(13), fontWeight: "700" }}>Ventes aujourd’hui</T><T style={{ fontSize: fs(24), fontWeight: "800", marginTop: 4 }}>{sales.toLocaleString("fr-FR")} DHS</T><T style={{ fontSize: fs(12) }}>Hors commandes annulées</T></Card>
          <Card style={{ flex: 1, marginBottom: 0 }}><T style={{ fontSize: fs(13), fontWeight: "700" }}>Commandes du jour</T><T style={{ fontSize: fs(24), fontWeight: "800", marginTop: 4 }}>{today.length}</T><T style={{ fontSize: fs(12) }}>{active.length} en cours au total</T></Card>
        </View>
        <GoldButton label="Ajouter une catégorie / sous-catégorie" icon="add" outline onPress={() => navigate("sellerCategories")} />
        <View style={{ height: 10 }} />
        <GoldButton label="Ajouter un article" icon="add" onPress={onAddArticle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 20, marginBottom: 10 }}>
          <T style={{ fontSize: fs(18), fontWeight: "800" }}>Commandes en cours ({active.length})</T>
          <GoldButton label="Voir tout" small onPress={() => navigate("orders")} />
        </View>
        {active.length === 0 ? <T style={{ textAlign: "center", marginVertical: 20 }}>Aucune commande en cours.</T> : null}
        {active.slice(0, 3).map((order) => <OrderGroupCard key={order.code} order={order} mode="seller" busy={busy} onStatusChange={onStatusChange} />)}
      </ScrollView>
    </AppFrame>
  );
}
