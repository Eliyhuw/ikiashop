import React, { useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, Text as NativeText, type TextProps, TextInput, View } from "react-native";
import { C } from "./theme";
import { money } from "./helpers";
import { s } from "./styles";
import type { DemoOrder, IconName, OrderStatus, Product, Screen, SellerTab } from "./types";

export function Text({ style, ...props }: TextProps) { return <NativeText {...props} style={[style, { fontFamily: "DM Sans", fontWeight: "400", color: "#000000" }]} />; }

export function ButtonText({ style, ...props }: TextProps) { return <NativeText {...props} style={[style, { fontFamily: "DM Sans", fontWeight: "400", color: "#FFFFFF" }]} />; }

export function Icon({ name, size = 20, color = C.ink }: { name: IconName; size?: number; color?: string }) { return <MaterialIcons name={name} size={size} color={color} />; }

export function ButtonIcon({ name, size = 20 }: { name: IconName; size?: number }) { return <Icon name={name} size={size} color="#FFFFFF" />; }

export function ProductImage({ product, style }: { product: Product; style: object }) {
  const [failed, setFailed] = useState(false);
  if (!product.imageUrl || failed) return <Icon name={product.icon} size={44} color={C.muted} />;
  return <Image source={{ uri: product.imageUrl }} accessibilityLabel={product.name} resizeMode="cover" style={style} onError={() => setFailed(true)} />;
}

export function Logo({ compact = false, large = false }: { compact?: boolean; large?: boolean }) { return <View style={s.logoRow}><Image source={require("../../../assets/images/logo2.png")} style={large ? s.logoImageSplash : compact ? s.logoImageCompact : s.logoImage} resizeMode="contain" accessibilityLabel="Ikiashop" /></View>; }

export function BrandMark() { return <View style={s.brandMark}><View style={[s.bag, s.bagMint]}><Text style={s.bagHandle}>⌒</Text></View><View style={[s.bag, s.bagPeach]}><Text style={s.bagHandle}>⌒</Text></View></View>; }

export function BackButton({ onPress }: { onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={onPress} style={({ pressed, hovered }) => [s.backButton, (pressed || hovered) && s.primaryHover]}><ButtonIcon name="arrow-back" size={20} /></Pressable>; }

export function PrimaryButton({ label, onPress, icon, dark = false, disabled = false }: { label: string; onPress: () => void; icon?: IconName; dark?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={({ pressed, hovered }) => [s.primaryButton, dark && s.darkButton, disabled && s.disabledButton, (pressed || hovered) && s.primaryHover]}>{icon ? <Icon name={icon} size={18} color="#FFFFFF" /> : null}<ButtonText style={[s.primaryButtonText, dark && s.darkButtonText]}>{label}</ButtonText></Pressable>;
}

export function GhostButton({ label, onPress, icon }: { label: string; onPress: () => void; icon?: IconName }) { return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed, hovered }) => [s.ghostButton, (pressed || hovered) && s.primaryHover]}>{icon ? <Icon name={icon} size={17} color="#FFFFFF" /> : null}<ButtonText style={s.ghostButtonText}>{label}</ButtonText></Pressable>; }

export function Field({ label, placeholder, value, onChangeText, secureTextEntry = false, icon }: { label?: string; placeholder: string; value: string; onChangeText: (value: string) => void; secureTextEntry?: boolean; icon?: IconName }) {
  return <View style={s.fieldWrap}>{label ? <Text style={s.fieldLabel}>{label}</Text> : null}<View style={s.inputWrap}>{icon ? <Icon name={icon} size={17} color={C.muted} /> : null}<TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#000000" secureTextEntry={secureTextEntry} style={s.input} autoCapitalize="none" /></View></View>;
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (value: string) => void; placeholder: string }) { return <View style={s.searchWrap}><Icon name="search" size={19} color={C.muted} /><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#000000" style={s.searchInput} /></View>; }

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) { return <View style={s.sectionTitleRow}><Text style={s.sectionTitle}>{title}</Text>{action && onAction ? <Pressable onPress={onAction} style={({ pressed, hovered }) => [s.sectionActionButton, (pressed || hovered) && s.primaryHover]}><ButtonText style={s.sectionAction}>{action}</ButtonText></Pressable> : null}</View>; }

export function StatusBadge({ status }: { status: string }) { return <View style={s.statusBadge}><ButtonText style={s.statusText}>{status}</ButtonText></View>; }

export function OrderCard({ order, onStatusPress }: { order: DemoOrder; onStatusPress: () => void }) { return <View style={s.orderCard}><View style={s.orderTopRow}><View><Text style={s.orderTitle}>#{order.id}</Text><Text style={s.orderMeta}>{order.customer} · {order.time}</Text></View><Pressable onPress={onStatusPress} style={({ pressed, hovered }) => [s.statusButton, (pressed || hovered) && s.primaryHover]}><StatusBadge status={order.status} /></Pressable></View><Text style={s.orderMeta}>{order.items} · {money(order.total)} · {order.location}</Text><Text style={s.orderMeta}>Paiement : à la livraison</Text></View>; }

export function ScreenHeader({ title, eyebrow, onBack, action }: { title: string; eyebrow?: string; onBack?: () => void; action?: React.ReactNode }) { return <View style={s.screenHeader}>{onBack ? <BackButton onPress={onBack} /> : null}<View style={s.headerTitleGroup}>{eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}<Text style={s.screenTitle}>{title}</Text></View>{action ?? <View style={s.headerSpacer} />}</View>; }

export function BottomNav({ items, active, onChange }: { items: { key: string; label: string; icon: IconName }[]; active: string; onChange: (key: string) => void }) { return <View style={s.bottomNav}>{items.map((item) => { const selected = active === item.key; return <Pressable key={item.key} onPress={() => onChange(item.key)} style={({ pressed, hovered }) => [s.navItem, (selected || pressed || hovered) && s.primaryHover]} accessibilityRole="button"><ButtonIcon name={item.icon} size={20} /><ButtonText style={[s.navLabel, selected && s.navLabelSelected]}>{item.label}</ButtonText></Pressable>; })}</View>; }

export function AppFrame({ children, bottomNav }: { children: React.ReactNode; bottomNav?: React.ReactNode }) { return <View style={s.appFrame}><View style={s.appContent}>{children}</View>{bottomNav}</View>; }

export function MarketplaceProductCard({ product, onPress }: { product: Product; onPress: () => void }) { return <Pressable onPress={onPress} style={({ pressed }) => [s.marketProductCard, pressed && s.pressed]}><View style={[s.marketProductThumb, { backgroundColor: product.color }]}><ProductImage product={product} style={s.marketProductImage} /><View style={s.stockDot}><Text style={s.stockDotText}>{product.stock} en stock</Text></View></View><View style={s.marketProductBody}><Text style={s.marketProductName} numberOfLines={2}>{product.name}</Text><View style={s.sellerBadge}><Text style={s.sellerBadgeText} numberOfLines={1}>{product.sellerName}</Text></View><Text style={s.marketProductPrice} numberOfLines={1}>{money(product.price)}</Text></View></Pressable>; }

export function SellerNav({ active, navigate }: { active: SellerTab; navigate: (screen: Screen) => void }) { const items: { key: SellerTab; label: string; icon: IconName; screen: Screen }[] = [{ key: "dashboard", label: "Accueil", icon: "home", screen: "dashboard" }, { key: "orders", label: "Commandes", icon: "receipt-long", screen: "orders" }, { key: "add", label: "Ajouter", icon: "add-circle-outline", screen: "add" }, { key: "inventory", label: "Articles", icon: "inventory-2", screen: "inventory" }]; return <BottomNav items={items} active={active} onChange={(key) => navigate(items.find((item) => item.key === key)?.screen ?? "dashboard")} />; }

export function StatCard({ label, value, suffix, trend }: { label: string; value: string; suffix: string; trend: string }) { return <View style={s.statCard}><Text style={s.statLabel}>{label}</Text><View style={s.statValueRow}><Text style={s.statValue}>{value}</Text><Text style={s.statSuffix}>{suffix}</Text></View><Text style={s.statTrend}>{trend}</Text></View>; }