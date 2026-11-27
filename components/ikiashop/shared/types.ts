import type React from "react";
import { MaterialIcons } from "@expo/vector-icons";

export type IconName = React.ComponentProps<typeof MaterialIcons>["name"];
export type Screen = "splash" | "promo" | "visitor" | "login" | "signup" | "customer" | "profile" | "product" | "cart" | "checkout" | "confirmation" | "sellerLogin" | "dashboard" | "add" | "orders" | "inventory" | "store" | "project" | "addProject";
export type SellerTab = "dashboard" | "orders" | "add" | "inventory";
export type OrderStatus = "À préparer" | "À confirmer" | "Prête" | "Livrée";
export type Product = { id: number; name: string; category: string; subcategory: string; sellerId: string; sellerName: string; price: number; stock: number; color: string; icon: IconName; description: string; imageUrl?: string | null; image2Url?: string | null; image3Url?: string | null };
export type DemoOrder = { id: string; customer: string; time: string; total: number; items: string; location: string; status: OrderStatus };
export type CartItem = { product: Product; quantity: number };
export type Seller = { id: string; name: string; initials: string; specialty: string; color: string; logoUrl?: string | null; bannerUrl?: string | null };
export type Project = { id: string; sellerId: string; title: string; category: string; description: string; color: string; imageUrl?: string | null };
