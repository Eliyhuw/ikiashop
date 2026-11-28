import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";
import { loadToken, setToken } from "@/lib/session";
import { C, Icon, Text, s, cleanText, prettyName, CredentialsModal, errorText } from "@/components/ikiashop/shared";
import type { CartItem, CustomerInfo, NewCredentials, OrderGroup, Product, Project, Screen, Seller, SellerArticle, SellerProfileData } from "@/components/ikiashop/shared";
import { AppTabBar, GuestBanner } from "@/components/ikiashop/shared/app-nav";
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
import { OrdersScreen } from "@/components/ikiashop/pages/OrdersScreen";
import { SellerArticlesScreen } from "@/components/ikiashop/pages/SellerArticlesScreen";
import { ArticleFormScreen } from "@/components/ikiashop/pages/ArticleFormScreen";
import { SellerCategoriesScreen } from "@/components/ikiashop/pages/SellerCategoriesScreen";
import { SellerProfileScreen } from "@/components/ikiashop/pages/SellerProfileScreen";

export default function HomeScreen() {
  const remoteProducts = trpc.marketplace.products.useQuery(undefined, { retry: false });
  const remoteSellers = trpc.marketplace.sellers.useQuery(undefined, { retry: false });
  const utils = trpc.useUtils();
  const placeOrder = trpc.marketplace.placeOrder.useMutation();
  const updateStatus = trpc.marketplace.updateOrderStatus.useMutation();

  const apiProducts = remoteProducts.data as unknown as Record<string, unknown>[] | undefined;
  const apiSellers = remoteSellers.data as unknown as Record<string, unknown>[] | undefined;
  const catalogProducts: Product[] = (apiProducts ?? []).map((item) => ({ id: Number(item.id), name: prettyName(item.name, "Article"), category: String(item.categoryName ?? "Autres"), subcategory: String(item.subcategoryName ?? "Autres"), sellerId: String(item.sellerId ?? ""), sellerName: prettyName(item.sellerName), price: Number(item.price ?? 0), stock: Number(item.stock ?? 0), color: C.paper, icon: "inventory-2", description: cleanText(item.description, 700), imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : null, image2Url: typeof item.image2Url === "string" ? item.image2Url : null, image3Url: typeof item.image3Url === "string" ? item.image3Url : null }));
  const catalogSellers: Seller[] = (apiSellers ?? []).map((item) => { const name = prettyName(item.name); return { id: String(item.id ?? ""), name, initials: name.slice(0, 2).toUpperCase(), specialty: cleanText(item.detail, 46, "Boutique Ikiashop"), color: C.saffron, deliveryFee: Number(item.deliveryFee ?? 0) || 0, logoUrl: typeof item.logoUrl === "string" ? item.logoUrl : null, bannerUrl: typeof item.bannerUrl === "string" ? item.bannerUrl : typeof item.coverUrl === "string" ? item.coverUrl : null }; });
  const [screen, setScreen] = useState<Screen>("splash"); const [cart, setCart] = useState<CartItem[]>([]); const [selectedProduct, setSelectedProduct] = useState<Product | null>(null); const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null); const [authenticatedSeller, setAuthenticatedSeller] = useState<Seller | null>(null); const [selectedProject, setSelectedProject] = useState<Project | null>(null); const [projects, setProjects] = useState<Project[]>([]); const [lastOrderId, setLastOrderId] = useState(""); const [toast, setToast] = useState(""); const [customer, setCustomer] = useState<CustomerInfo | null>(null); const [credentials, setCredentials] = useState<NewCredentials | null>(null); const [checkoutError, setCheckoutError] = useState(""); const [editingArticle, setEditingArticle] = useState<SellerArticle | null>(null); const { width } = useWindowDimensions();
  const sellerOrdersQuery = trpc.marketplace.sellerOrders.useQuery(undefined, { enabled: Boolean(authenticatedSeller), refetchInterval: 15000, retry: false });
  const sellerOrders = (sellerOrdersQuery.data ?? []) as unknown as OrderGroup[];
  // Au démarrage : on relit le jeton enregistré et on rouvre directement la session (client ou vendeur),
  // au lieu de repasser par l'écran d'intro avec un état vide (c'était la « déconnexion toute seule »).
  useEffect(() => {
    let alive = true;
    const restore = async (): Promise<Screen> => {
      const token = await loadToken();
      if (!token) return "promo";
      try {
        const me = await utils.marketplace.me.fetch();
        if (me) { if (alive) setCustomer(me as unknown as CustomerInfo); return "customer"; }
      } catch { /* jeton client absent ou refusé */ }
      try {
        const profile = (await utils.marketplace.sellerProfile.fetch()) as unknown as SellerProfileData;
        if (profile?.id) {
          const name = prettyName(profile.name, "Ma boutique");
          const seller: Seller = { id: String(profile.id), name, initials: name.slice(0, 2).toUpperCase(), specialty: cleanText(profile.detail, 46, "Boutique Ikiashop"), color: C.saffron, deliveryFee: Number(profile.deliveryFee ?? 0) || 0, logoUrl: profile.logoUrl ?? null };
          if (alive) { setAuthenticatedSeller(seller); setSelectedSeller(seller); }
          return "dashboard";
        }
      } catch { /* jeton vendeur absent ou refusé */ }
      return "promo";
    };
    const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    void Promise.all([Promise.race([restore(), pause(6000).then((): Screen => "promo")]), pause(850)]).then(([target]) => { if (alive) setScreen((current) => (current === "splash" ? target : current)); });
    return () => { alive = false; };
  }, []);
  const navigate = (next: Screen) => setScreen(next); const goHome = () => navigate(authenticatedSeller ? "visitor" : customer ? "customer" : "visitor"); const openArticleForm = (article: SellerArticle | null) => { setEditingArticle(article); navigate("articleForm"); }; const showToast = (message: string) => { setToast(message); setTimeout(() => setToast(""), 2200); }; const openSeller = (seller: Seller) => { setSelectedSeller(seller); navigate("store"); }; const openProject = (project: Project) => { setSelectedProject(project); navigate("project"); }; const submitProject = (title: string, category: string, description: string) => { if (!authenticatedSeller) { navigate("sellerLogin"); return; } const seller = authenticatedSeller; setSelectedSeller(seller); const project: Project = { id: `project-${Date.now()}`, sellerId: seller.id, title: title.trim() || "Nouveau projet", category: category.trim() || "Projet", description: description.trim() || "Un nouveau projet présenté par la boutique.", color: C.peach }; setProjects((current) => [project, ...current]); setSelectedProject(project); navigate("project"); showToast("Projet ajouté à la boutique"); };
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0); const openProduct = (product: Product) => { setSelectedProduct(product); navigate("product"); }; const addToCart = (product: Product, quantity: number) => { setCart((current) => { const existing = current.find((item) => item.product.id === product.id); return existing ? current.map((item) => item.product.id === product.id ? { ...item, quantity: Math.min(product.stock, item.quantity + quantity) } : item) : [...current, { product, quantity }]; }); navigate("cart"); showToast("Article ajouté au panier"); }; const changeCartQuantity = (productId: number, delta: number) => setCart((current) => current.flatMap((item) => item.product.id !== productId ? [item] : item.quantity + delta <= 0 ? [] : [{ ...item, quantity: Math.min(item.product.stock, item.quantity + delta) }])); const confirmOrder = (fullName: string, address: string, phone: string) => {
    setCheckoutError("");
    if (!cart.length) { setCheckoutError("Votre panier est vide."); return; }
    if (cart.some((item) => !Number(item.product.sellerId))) { setCheckoutError("Un article du panier n’a pas de vendeur identifié."); return; }
    placeOrder.mutate(
      { customerName: fullName, phone, address, paymentMethod: "livraison", items: cart.map((item) => ({ productId: item.product.id, quantity: item.quantity, sellerId: Number(item.product.sellerId) })) },
      {
        onSuccess: async (result) => {
          if (result.token && !authenticatedSeller) await setToken(result.token);
          if (result.user && !authenticatedSeller) setCustomer(result.user as unknown as CustomerInfo);
          if (result.credentials) setCredentials(result.credentials);
          setLastOrderId(result.code); setCart([]);
          void utils.marketplace.customerOrders.invalidate(); void utils.marketplace.products.invalidate();
          navigate("confirmation"); showToast("Commande envoyée au vendeur");
        },
        onError: (error) => setCheckoutError(errorText(error.message)),
      },
    );
  };
  const completeCustomerLogin = async (result: unknown) => {
    const data = (result && typeof result === "object" ? result : {}) as Record<string, unknown>;
    if (typeof data.token === "string") await setToken(data.token);
    const { token: _token, role: _role, ...profile } = data;
    setCustomer(profile as unknown as CustomerInfo);
    void utils.marketplace.customerOrders.invalidate();
    navigate("customer"); showToast(`Bienvenue ${prettyName(data.name, "")}`.trim());
  };
  const logoutCustomer = () => { void setToken(null); setCustomer(null); setCredentials(null); utils.marketplace.customerOrders.reset(); navigate("visitor"); showToast("Vous êtes déconnecté"); };
  const deliveryFees: Record<string, number> = Object.fromEntries(catalogSellers.map((seller) => [seller.id, seller.deliveryFee ?? 0]));
  const accountDeleted = () => { void setToken(null); setCustomer(null); setCredentials(null); utils.marketplace.customerOrders.reset(); navigate("visitor"); showToast("Votre compte a été supprimé"); };
  const changeOrderStatus = (code: string, status: string) => updateStatus.mutate({ code, status: status as "confirmée" }, { onSuccess: () => { void utils.marketplace.sellerOrders.invalidate(); showToast(`Commande ${status}`); }, onError: (error) => showToast(errorText(error.message)) });
  const completeSellerLogin = (result: unknown) => { const data = (result && typeof result === "object" ? result : {}) as Record<string, unknown>; const id = String(data.id ?? ""); if (!id) { showToast("Impossible d’identifier ce vendeur"); navigate("sellerLogin"); return; } if (typeof data.token === "string") void setToken(data.token); void utils.marketplace.sellerOrders.invalidate(); const found = catalogSellers.find((item) => item.id === id); const loginName = prettyName(data.name, ""); const seller: Seller = found ? (loginName ? { ...found, name: loginName, initials: loginName.slice(0, 2).toUpperCase() } : found) : { id, name: prettyName(data.name, "Ma boutique"), initials: prettyName(data.name, "MB").slice(0, 2).toUpperCase(), specialty: cleanText(data.detail, 46, "Boutique Ikiashop"), color: C.saffron, logoUrl: typeof data.image === "string" ? data.image : null }; setAuthenticatedSeller(seller); setSelectedSeller(seller); navigate("dashboard"); showToast("Espace vendeur ouvert"); }; const logoutSeller = () => { void setToken(null); utils.marketplace.sellerOrders.reset(); setAuthenticatedSeller(null); setSelectedSeller(null); navigate("visitor"); showToast("Espace vendeur fermé"); };
  const shown: Screen = screen === "visitor" && customer && !authenticatedSeller ? "customer" : screen;
  // Une seule barre pour toutes les pages : bloc visiteur (non connecté), onglets client ou onglets vendeur.
  const HOME_SCREENS: Screen[] = ["visitor", "customer", "product", "store", "project", "addProject"];
  const CART_SCREENS: Screen[] = ["cart", "checkout", "confirmation"];
  const sellerActive = HOME_SCREENS.includes(shown) || CART_SCREENS.includes(shown) ? "home" : shown === "dashboard" ? "dash" : shown === "sellerArticles" || shown === "articleForm" || shown === "sellerCategories" ? "articles" : shown === "orders" ? "orders" : shown === "sellerProfile" ? "profile" : "";
  const customerActive = HOME_SCREENS.includes(shown) ? "home" : CART_SCREENS.includes(shown) ? "cart" : shown === "profile" ? "profile" : "";
  const bar = ["splash", "promo", "login", "signup", "sellerLogin"].includes(shown) ? null : authenticatedSeller ? <AppTabBar mode="seller" active={sellerActive} navigate={navigate} cartCount={cartCount} /> : customer ? <AppTabBar mode="customer" active={customerActive} navigate={navigate} cartCount={cartCount} /> : <GuestBanner navigate={navigate} />;
  const content = (() => { switch (shown) { case "splash": return <SplashScreen onSkip={() => navigate("promo")} />;
  case "promo": return <PromoIntroScreen navigate={navigate} />; case "visitor": return <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} onOpenSeller={openSeller} />; case "login": return <LoginScreen navigate={navigate} onLogin={completeCustomerLogin} />; case "signup": return <SignupScreen navigate={navigate} onSignup={completeCustomerLogin} />; case "customer": return <CustomerHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "profile": return <ProfileScreen navigate={navigate} onLogout={logoutCustomer} customer={customer} onCustomerUpdated={(updated) => { setCustomer(updated); showToast("Profil mis à jour"); }} onAccountDeleted={accountDeleted} cartCount={cartCount} />; case "product": return selectedProduct ? <ProductDetailScreen product={selectedProduct} onBack={goHome} onAdd={addToCart} /> : <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "cart": return <CartScreen items={cart} onBack={goHome} onChangeQty={changeCartQuantity} onCheckout={() => navigate("checkout")} />; case "checkout": return <CheckoutScreen items={cart} onBack={() => navigate("cart")} onConfirm={confirmOrder} submitting={placeOrder.isPending} error={checkoutError} defaults={customer} fees={deliveryFees} />; case "confirmation": return <ConfirmationScreen orderId={lastOrderId} onContinue={goHome} onOrders={() => navigate("profile")} />; case "sellerLogin": return <SellerLogin navigate={navigate} onLogin={completeSellerLogin} />; case "dashboard": return <DashboardScreen navigate={navigate} orders={sellerOrders} sellerName={authenticatedSeller?.name} busy={updateStatus.isPending} onStatusChange={changeOrderStatus} onAddArticle={() => openArticleForm(null)} />; case "sellerArticles": return <SellerArticlesScreen navigate={navigate} onEdit={openArticleForm} onToast={showToast} />; case "sellerCategories": return <SellerCategoriesScreen navigate={navigate} onToast={showToast} />; case "articleForm": return <ArticleFormScreen article={editingArticle} onBack={() => navigate("sellerArticles")} onSaved={(message) => { showToast(message); navigate("sellerArticles"); }} />; case "sellerProfile": return <SellerProfileScreen navigate={navigate} onLogout={logoutSeller} onUpdated={(name) => { setAuthenticatedSeller((current) => current ? { ...current, name: prettyName(name, current.name), initials: prettyName(name, current.name).slice(0, 2).toUpperCase() } : current); showToast("Profil de la boutique mis à jour"); }} />; case "orders": return <OrdersScreen navigate={navigate} orders={sellerOrders} loading={sellerOrdersQuery.isLoading} errorMessage={sellerOrdersQuery.error ? errorText(sellerOrdersQuery.error.message) : undefined} busy={updateStatus.isPending} onStatusChange={changeOrderStatus} onRefresh={() => void sellerOrdersQuery.refetch()} />; case "store": return selectedSeller ? <SellerStoreScreen seller={selectedSeller} products={catalogProducts.filter((product) => product.sellerId === selectedSeller.id)} onBack={goHome} onProductPress={openProduct} onAddProject={() => navigate("addProject")} canManage={Boolean(authenticatedSeller && authenticatedSeller.id === selectedSeller.id)} /> : <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "project": return selectedProject && selectedSeller ? <ProjectDetailScreen project={selectedProject} seller={selectedSeller} onBack={() => navigate("store")} onAddProject={() => navigate("addProject")} canManage={Boolean(authenticatedSeller && authenticatedSeller.id === selectedSeller.id)} /> : <VisitorHome navigate={navigate} onProductPress={openProduct} onCartPress={() => navigate("cart")} onOpenSeller={openSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />; case "addProject": return authenticatedSeller ? <AddProjectScreen seller={authenticatedSeller} onBack={() => navigate("dashboard")} onSubmit={submitProject} /> : <SellerLogin navigate={navigate} onLogin={completeSellerLogin} />; } })();
  return <ScreenContainer containerClassName="bg-[#F6F0E5]" safeAreaClassName="bg-[#F6F0E5]"><View style={s.centerStage}><View style={[s.deviceShell, width > 560 && s.deviceShellDesktop]}>{(remoteProducts.error || remoteSellers.error) && (shown === "visitor" || shown === "customer") ? <View style={{ backgroundColor: "#F8DCD0", paddingHorizontal: 14, paddingVertical: 8 }}><Text style={{ fontSize: 13 }}>Données indisponibles : {errorText((remoteProducts.error ?? remoteSellers.error)?.message ?? "serveur injoignable")}</Text></View> : null}<View style={{ flex: 1 }}>{content}</View>{bar}</View></View><CredentialsModal credentials={credentials} onClose={() => setCredentials(null)} />{toast ? <View style={s.toast}><Icon name="check-circle" size={18} color={C.mint} /><Text style={s.toastText}>{toast}</Text></View> : null}</ScreenContainer>;
}
