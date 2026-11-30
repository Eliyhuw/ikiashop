import React, { useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, type TextProps, View } from "react-native";
import { FText as NativeText, FTextInput as TextInput } from "./fonts";
import { C } from "./theme";
import { money } from "./helpers";
import { s } from "./styles";
import type { IconName, Product, Screen } from "./types";
import { PressScale, Scanner } from "./motion";

export function Text({ style, ...props }: TextProps) { return <NativeText {...props} style={[style, { fontFamily: "SFProDisplay-Regular", fontWeight: "400", color: "#000000" }]} />; }

export function ButtonText({ style, ...props }: TextProps) { return <NativeText {...props} style={[style, { fontFamily: "SFProDisplay-Regular", fontWeight: "400", color: "#FFFFFF" }]} />; }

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
  return <PressScale accessibilityRole="button" onPress={onPress} disabled={disabled} style={({ pressed, hovered }) => [s.primaryButton, dark && s.darkButton, disabled && s.disabledButton, (pressed || hovered) && s.primaryHover]}>{icon ? <Icon name={icon} size={20} color="#FFFFFF" /> : null}<ButtonText style={[s.primaryButtonText, dark && s.darkButtonText]}>{label}</ButtonText></PressScale>;
}

export function GhostButton({ label, onPress, icon }: { label: string; onPress: () => void; icon?: IconName }) { return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed, hovered }) => [s.ghostButton, (pressed || hovered) && s.primaryHover]}>{icon ? <Icon name={icon} size={17} color="#FFFFFF" /> : null}<ButtonText style={s.ghostButtonText}>{label}</ButtonText></Pressable>; }

export function Field({ label, placeholder, value, onChangeText, secureTextEntry = false, icon }: { label?: string; placeholder: string; value: string; onChangeText: (value: string) => void; secureTextEntry?: boolean; icon?: IconName }) {
  return <View style={s.fieldWrap}>{label ? <Text style={s.fieldLabel}>{label}</Text> : null}<View style={s.inputWrap}>{icon ? <Icon name={icon} size={17} color={C.muted} /> : null}<TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#000000" secureTextEntry={secureTextEntry} style={s.input} autoCapitalize="none" /></View></View>;
}

export function SearchField({ value, onChangeText, placeholder, scanning = false }: { value: string; onChangeText: (value: string) => void; placeholder: string; scanning?: boolean }) { return <View style={s.searchWrap}><Icon name="search" size={19} color={C.muted} /><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#000000" style={[s.searchInput, { outlineStyle: "none", outlineWidth: 0 } as object]} /><Scanner active={scanning} /></View>; }

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) { return <View style={s.sectionTitleRow}><Text style={s.sectionTitle}>{title}</Text>{action && onAction ? <Pressable onPress={onAction} style={({ pressed, hovered }) => [s.sectionActionButton, (pressed || hovered) && s.primaryHover]}><ButtonText style={s.sectionAction}>{action}</ButtonText></Pressable> : null}</View>; }

export function StatusBadge({ status }: { status: string }) { return <View style={s.statusBadge}><ButtonText style={s.statusText}>{status}</ButtonText></View>; }


export function ScreenHeader({ title, eyebrow, onBack, action }: { title: string; eyebrow?: string; onBack?: () => void; action?: React.ReactNode }) { return <View style={s.screenHeader}>{onBack ? <BackButton onPress={onBack} /> : null}<View style={s.headerTitleGroup}>{eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}<Text style={s.screenTitle}>{title}</Text></View>{action ?? <View style={s.headerSpacer} />}</View>; }


export function AppFrame({ children, bottomNav }: { children: React.ReactNode; bottomNav?: React.ReactNode }) { return <View style={s.appFrame}><View style={s.appContent}>{children}</View>{bottomNav}</View>; }

export function MarketplaceProductCard({ product, onPress, dimmed = false, onHoverChange }: { product: Product; onPress: () => void; dimmed?: boolean; onHoverChange?: (hovered: boolean) => void }) { return <Pressable onPress={onPress} onHoverIn={() => onHoverChange?.(true)} onHoverOut={() => onHoverChange?.(false)} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [s.marketProductCard, hovered && s.marketProductCardHover, dimmed && { opacity: 0.72 }, pressed && s.pressed, { transitionProperty: "opacity, box-shadow", transitionDuration: "180ms" } as object]}><View style={[s.marketProductThumb, { backgroundColor: product.color }]}><ProductImage product={product} style={s.marketProductImage} /><View style={s.stockDot}><Text style={s.stockDotText}>{product.stock} en stock</Text></View></View><View style={s.marketProductBody}><Text style={s.marketProductName} numberOfLines={2}>{product.name}</Text><View style={s.sellerBadge}><Text style={s.sellerBadgeText} numberOfLines={1}>{product.sellerName}</Text></View><Text style={s.marketProductPrice} numberOfLines={1}>{money(product.price)}</Text></View></Pressable>; }


