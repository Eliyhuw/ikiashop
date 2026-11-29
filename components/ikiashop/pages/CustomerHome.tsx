import { ScrollView, View } from "react-native";
import { Text, Icon, AppFrame, MarketplaceCatalog } from "../shared";
import { C, s } from "../shared";
import type { Screen, Product, Seller } from "../shared";

/** Accueil client connecté : catalogue + barre d'onglets (Accueil, Panier, Profil) ; le panier et le profil ne sont donc pas répétés dans l'en-tête. */
export function CustomerHome({ navigate, onProductPress, onCartPress, onOpenSeller, cartCount, catalogProducts, catalogSellers }: { navigate: (screen: Screen) => void; onProductPress: (product: Product) => void; onCartPress: () => void; onOpenSeller: (seller: Seller) => void; cartCount: number; catalogProducts: Product[]; catalogSellers: Seller[] }) {
  return (
    <AppFrame>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
        <View style={s.topBar}>
          <View><Text style={s.eyebrow}>Bonjour</Text><Text style={s.welcomeTitle}>Découvrez <Text style={s.heroAccent}>les essentiels.</Text></Text></View>
        </View>
        <View style={s.promoCard}><View style={s.promoCopy}><Text style={s.promoTitle}>10% de réduction</Text><Text style={s.promoSub}>Pour votre première commande</Text><View style={s.promoPill}><Text style={s.promoPillText}>J’en profite</Text></View></View><Text style={s.promoShape}>✦</Text></View>
        <MarketplaceCatalog hideCart onProductPress={onProductPress} onCartPress={onCartPress} onOpenSeller={onOpenSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />
        <View style={s.smallInfoCard}><View style={s.infoIcon}><Icon name="local-shipping" size={20} color={C.mintInk} /></View><View style={s.infoCopy}><Text style={s.infoTitle}>Livraison nationale</Text><Text style={s.infoText}>Suivez chaque étape de votre commande. Paiement uniquement à la livraison.</Text></View><Icon name="chevron-right" size={18} color={C.muted} /></View>
      </ScrollView>
    </AppFrame>
  );
}
