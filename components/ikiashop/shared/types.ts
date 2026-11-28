import type React from "react";
import { MaterialIcons } from "@expo/vector-icons";

export type IconName = React.ComponentProps<typeof MaterialIcons>["name"];
export type Screen = "splash" | "promo" | "visitor" | "login" | "signup" | "customer" | "profile" | "product" | "cart" | "checkout" | "confirmation" | "sellerLogin" | "dashboard" | "orders" | "store" | "project" | "addProject" | "sellerArticles" | "sellerCategories" | "articleForm" | "sellerProfile";
export type Product = { id: number; name: string; category: string; subcategory: string; sellerId: string; sellerName: string; price: number; stock: number; color: string; icon: IconName; description: string; imageUrl?: string | null; image2Url?: string | null; image3Url?: string | null };
export type CartItem = { product: Product; quantity: number };
export type Seller = { id: string; name: string; initials: string; specialty: string; color: string; logoUrl?: string | null; bannerUrl?: string | null; deliveryFee?: number };
export type Project = { id: string; sellerId: string; title: string; category: string; description: string; color: string; imageUrl?: string | null };

export type OrderHistoryEntry = { status: string; remark: string; date: Date | string };
export type OrderLine = { id: number; productName: string; quantity: number; unitPrice: number };
/** Une commande = un code + un vendeur (côté vendeur : toutes les lignes de son stock). */
export type OrderGroup = {
  code: string; sellerId: number; sellerName: string | null; status: string; orderDate: Date | string; paymentMethod: string;
  customerId: number | null; customerName: string | null; customerPhone: string | null; customerAddress: string | null;
  lines: OrderLine[]; subtotal: number; shippingFee: number; total: number; history: OrderHistoryEntry[];
};
export type CustomerInfo = { id: number; name: string; email?: string | null; phone: string; address?: string | null; city?: string | null };
export type NewCredentials = { login: string; password: string; email: string };

export type SellerArticle = {
  id: number; code: string; name: string; brand: string | null; stock: number; price: number; previousPrice: number | null;
  description: string | null; availability: string | null; categoryId: number | null; categoryName: string | null;
  subcategoryId: number | null; subcategoryName: string | null; imageUrl?: string | null;
  image2Url?: string | null; image3Url?: string | null; prodtypeId?: number | null; offer?: string | null; shippingCharge?: number | null;
};
export type SellerProfileData = { id: number; username: string | null; name: string | null; phone: string | null; phone1: string | null; address: string | null; deliveryFee: number | null; detail: string | null; logoUrl?: string | null };
