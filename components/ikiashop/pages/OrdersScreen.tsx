import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text, ButtonText, SearchField, OrderCard, ScreenHeader, AppFrame, SellerNav } from "../shared";
import { C, s } from "../shared";
import type { Screen, OrderStatus, DemoOrder } from "../shared";

export function OrdersScreen({ navigate, sellerOrders, setSellerOrders }: { navigate: (screen: Screen) => void; sellerOrders: DemoOrder[]; setSellerOrders: React.Dispatch<React.SetStateAction<DemoOrder[]>> }) {
  const [search, setSearch] = useState(""); const [filter, setFilter] = useState("Toutes"); const filters = ["Toutes", "À confirmer", "À préparer", "Prête"];
  const visible = sellerOrders.filter((o) => (filter === "Toutes" || o.status === filter) && `${o.id} ${o.customer}`.toLowerCase().includes(search.toLowerCase()));
  const advance = (id: string) => { const seq: OrderStatus[] = ["À confirmer", "À préparer", "Prête", "Livrée"]; setSellerOrders((current) => current.map((order) => order.id !== id ? order : { ...order, status: seq[(seq.indexOf(order.status) + 1) % seq.length] })); };
  return <AppFrame bottomNav={<SellerNav active="orders" navigate={navigate} />}><ScrollView contentContainerStyle={s.scrollContent}><ScreenHeader title="Commandes" eyebrow="SUIVI EN TEMPS RÉEL" onBack={() => navigate("dashboard")} action={<View style={s.initialAvatar}><Text style={s.initialAvatarText}>A</Text></View>} /><View style={s.orderSummary}><Text style={s.summaryNumber}>{sellerOrders.length}</Text><Text style={s.summaryLabel}>commandes aujourd’hui</Text></View><View style={s.filterRow}>{filters.map((item) => <Pressable key={item} onPress={() => setFilter(item)} style={({ pressed, hovered }) => [s.filterChip, filter === item && s.filterChipActive, (pressed || hovered) && s.primaryHover]}><ButtonText style={[s.filterChipText, filter === item && s.filterChipTextActive]}>{item}</ButtonText></Pressable>)}</View><SearchField value={search} onChangeText={setSearch} placeholder="Rechercher une commande" /><View style={s.orderList}>{visible.map((order) => <OrderCard key={order.id} order={order} onStatusPress={() => advance(order.id)} />)}</View>{visible.length === 0 ? <Text style={s.emptyText}>Aucune commande dans ce filtre.</Text> : null}<Text style={s.tapHint}>Touchez un statut pour simuler son avancement.</Text></ScrollView></AppFrame>;
}
