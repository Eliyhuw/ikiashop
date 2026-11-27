import { getApiBaseUrl } from "@/constants/oauth";
import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";
import { C, Icon, Text, s, cleanText, prettyName } from "@/components/ikiashop/shared";
import type { CartItem, DemoOrder, Product, Project, Screen, Seller } from "@/components/ikiashop/shared";
import { SplashScreen } from "@/components/ikiashop/pages/SplashScreen";
import { PromoIntroScreen } from "@/components/ikiashop/pages/PromoIntroScreen";
import { SellerStoreScreen } from "@/components/ikiashop/pages/SellerStoreScreen";
import { ProjectDetailScreen } from "@/components/ikiashop/pages/ProjectDetailScreen";
import { AddProjectScreen } from "@/components/ikiashop/pages/AddProjectScreen";
import { ProductDetailScreen } from "@/components/ikiashop/pages/ProductDetailScreen";
import { CartScreen } from "@/components/ikiashop/pages/CartScreen";
import { CheckoutScreen } from "@/components/ikiashop/pages/CheckoutScreen";
import { ConfirmationScreen } from "@/components/ikiashop/pages/ConfirmationScreen";
import { VisitorHome } from "@/components/ikiashop/pages/VisitorHome";
import { LoginScreen } from "@/components/ikiashop/pages/LoginScreen";
import { SignupScreen } from "@/components/ikiashop/pages/SignupScreen";
import { CustomerHome } from "@/components/ikiashop/pages/CustomerHome";
import { ProfileScreen } from "@/components/ikiashop/pages/ProfileScreen";
import { SellerLogin } from "@/components/ikiashop/pages/SellerLogin";
import { DashboardScreen } from "@/components/ikiashop/pages/DashboardScreen";
import { AddArticleScreen } from "@/components/ikiashop/pages/AddArticleScreen";
import { OrdersScreen } from "@/components/ikiashop/pages/OrdersScreen";
import { InventoryScreen } from "@/components/ikiashop/pages/InventoryScreen";

export default function HomeScreen() {
  const remoteProducts = trpc.marketplace.products.useQuery(undefined, { retry: false });
  const remoteSellers = trpc.marketplace.sellers.useQuery(undefined, { retry: false });

    console.log("[MARKETPLACE] API URL:", getApiBaseUrl());

    console.log("[MARKETPLACE] Products:", {
      status: remoteProducts.status,
      isLoading: remoteProducts.isLoading,
      error: remoteProducts.error?.message,
      isArray: Array.isArray(remoteProducts.data),
      count: remoteProducts.data?.length,
    });

    console.log("[MARKETPLACE] Sellers:", {
      status: remoteSellers.status,
      isLoading: remoteSellers.isLoading,
      error: remoteSellers.error?.message,
      isArray: Array.isArray(remoteSellers.data),
      count: remoteSellers.data?.length,
    });

  const apiProducts = remoteProducts.data as unknown as Record<string, unknown>[] | undefined;
  const apiSellers = remoteSellers.data as unknown as Record<string, unknown>[] | undefined;
  const catalogProducts: Product[] = (apiProducts ?? []).map((item) => ({ id: Number(item.id), name: prettyName(item.name, "Article"), category: String(item.categoryName ?? "Autres"), subcategory: String(item.subcategoryName ?? "Autres"), sellerId: String(item.sellerId ?? ""), sellerName: prettyName(item.sellerName), price: Number(item.price ?? 0), stock: Number(item.stock ?? 0), color: C.paper, icon: "inventory-2", description: cleanText(item.description, 700), imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : null, image2Url: typeof item.image2Url === "string" ? item.image2Url : null, image3Url: typeof item.image3Url === "string" ? item.image3Url : null }));
  const catalogSellers: Seller[] = (apiSellers ?? []).map((item) => { const name = prettyName(item.name); return { id: String(item.id ?? ""), name, initials: name.slice(0, 2).toUpperCase(), specialty: cleanText(item.detail, 46, "Boutique Ikiashop"), color: C.saffron, logoUrl: typeof item.logoUrl === "string" ? item.logoUrl : null, bannerUrl: typeof item.bannerUrl === "string" ? item.bannerUrl : typeof item.coverUrl === "string" ? item.coverUrl : null }; });
  const [screen, setScreen] = useState<Screen>("splash"); const [sellerOrders, setSellerOrders] = useState<DemoOrder[]>([]); const [inventory, setInventory] = useState<Product[]>([]); const [cart, setCart] = useState<CartItem[]>([]); const [selectedProduct, setSelectedProduct] = useState<Product | null>(null); const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null); const [authenticatedSeller, setAuthenticatedSeller] = useState<Seller | null>(null); const [selectedProject, setSelectedProject] = useState<Project | null>(null); const [projects, setProjects] = useState<Project[]>([]); const [lastOrderId, setLastOrderId] = useState(""); const [toast, setToast] = useState(""); const { width } = useWindowDimensions();
  useEffect(() => { const timer = setTimeout(() => setScreen("promo"), 850); return () => clearTimeout(timer); }, []);
  const navigate = (next: Screen) => setScreen(next); const showToast = (message: string) => { setToast(message); setTimeout(() => setToast(""), 2200); }; const addProduct = (product: Product) => { setInventory((current) => [product, ...current]); showToast("Article ajouté à votre catalogue"); }; const openSeller = (seller: Seller) => { setSelectedSeller(seller); navigate("store"); }; const openProject = (project: Project) => { setSelectedProject(project); navigate("project"); }; const submitProject = (title: string, category: string, description: string) => { if (!authenticatedSeller) { navigate("sellerLogin"); return; } const seller = authenticatedSeller; setSelectedSeller(seller); const project: Project = { id: `project-${Date.now()}`, sellerId: seller.id, title: title.trim() || "Nouveau projet", category: category.trim() || "Projet", description: description.trim() || "Un nouveau projet présenté par la boutique.", color: C.peach }; setProjects((current) => [project, ...current]); setSelectedProject(project); navigate("project"); showToast("Projet ajouté à la boutique"); };
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0); const openProduct = (product: Product) => { setSelectedProduct(product); navigate("product"); }; const addToCart = (product: Product, quantity: number) => { setCart((current) => { const existing = current.find((item) => item.product.id === product.id); return existing ? current.map((item) => item.product.id === product.id ? { ...item, quantity: Math.min(product.stock, item.quantity + quantity) } : item) : [...current, { product, quantity }]; }); navigate("cart"); showToast("Article ajouté au panier"); }; const changeCartQuantity = (productId: number, delta: number) => setCart((current) => current.flatMap((item) => item.product.id !== productId ? [item] : item.quantity + delta <= 0 ? [] : [{ ...item, quantity: Math.min(item.product.stock, item.quantity + delta) }])); const confirmOrder = (customer: string, address: string, phone: string) => { void customer; void address; void phone; const orderId = `CMD-${Date.now()}`; setLastOrderId(orderId); setCart([]); navigate("confirmation"); showToast("Commande envoyée au vendeur"); };
  const completeSellerLogin = (result: unknown) => { const data = (result && typeof result === "object" ? result : {}) as Record<string, unknown>; const id = String(data.id ?? ""); if (!id) { showToast("Impossible d’identifier ce vendeur"); navigate("sellerLogin"); return; } const seller = catalogSellers.find((item) => item.id === id) ?? { id, name: prettyName(data.name, "Ma boutique"), initials: prettyName(data.name, "MB").slice(0, 2).toUpperCase(), specialty: cleanText(data.detail, 46, "Boutique Ikiashop"), color: C.saffron, logoUrl: typeof data.image === "string" ? data.image : null }; setAuthenticatedSeller(seller); setSelectedSeller(seller); navigate("dashboard"); showToast("Espace vendeur ouvert"); }; const logoutSeller = () => { setAuthenticatedSeller(null); setSelectedSeller(null); navigate("visitor"); showToast("Espace vendeur fermé"); };
  const content = (() => { switch (screen) { case "splash": return <SplashScreen onSkip={() => navigate("promo")} />;
  case "promo": return <PromoIntroScreen navigate={navigate} />; case "visitor": return <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} onOpenSeller={openSeller} />; case "login": return <LoginScreen navigate={navigate} onLogin={() => { navigate("customer"); showToast("Bienvenue Ethan"); }} />; case "signup": return <SignupScreen navigate={navigate} onSignup={() => { navigate("customer"); showToast("Compte créé"); }} />; case "customer": return <CustomerHome navigate={navigate} onLogout={() => { navigate("visitor"); showToast("Vous êtes déconnecté"); }} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "profile": return <ProfileScreen navigate={navigate} onLogout={() => { navigate("visitor"); showToast("Vous êtes déconnecté"); }} />; case "product": return selectedProduct ? <ProductDetailScreen product={selectedProduct} onBack={() => navigate("visitor")} onAdd={addToCart} /> : <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "cart": return <CartScreen items={cart} onBack={() => navigate("visitor")} onChangeQty={changeCartQuantity} onCheckout={() => navigate("checkout")} />; case "checkout": return <CheckoutScreen items={cart} onBack={() => navigate("cart")} onConfirm={confirmOrder} />; case "confirmation": return <ConfirmationScreen orderId={lastOrderId} onContinue={() => navigate("visitor")} onOrders={() => navigate("profile")} />; case "sellerLogin": return <SellerLogin navigate={navigate} onLogin={completeSellerLogin} />; case "dashboard": return <DashboardScreen navigate={navigate} sellerOrders={sellerOrders} onLogout={logoutSeller} />; case "add": return <AddArticleScreen navigate={navigate} onAdd={addProduct} />; case "orders": return <OrdersScreen navigate={navigate} sellerOrders={sellerOrders} setSellerOrders={setSellerOrders} />; case "inventory": return <InventoryScreen navigate={navigate} inventory={inventory} onAdd={() => navigate("add")} />; case "store": return selectedSeller ? <SellerStoreScreen seller={selectedSeller} products={catalogProducts.filter((product) => product.sellerId === selectedSeller.id)} onBack={() => navigate("visitor")} onProductPress={openProduct} onAddProject={() => navigate("addProject")} canManage={Boolean(authenticatedSeller && authenticatedSeller.id === selectedSeller.id)} /> : <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "project": return selectedProject && selectedSeller ? <ProjectDetailScreen project={selectedProject} seller={selectedSeller} onBack={() => navigate("store")} onAddProject={() => navigate("addProject")} canManage={Boolean(authenticatedSeller && authenticatedSeller.id === selectedSeller.id)} /> : <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "addProject": return authenticatedSeller ? <AddProjectScreen seller={authenticatedSeller} onBack={() => navigate("dashboard")} onSubmit={submitProject} /> : <SellerLogin navigate={navigate} onLogin={completeSellerLogin} />; } })();
  return <ScreenContainer containerClassName="bg-[#F6F0E5]" safeAreaClassName="bg-[#F6F0E5]"><View style={s.centerStage}><View style={[s.deviceShell, width > 560 && s.deviceShellDesktop]}>{content}</View></View>{toast ? <View style={s.toast}><Icon name="check-circle" size={18} color={C.mint} /><Text style={s.toastText}>{toast}</Text></View> : null}</ScreenContainer>;
}
