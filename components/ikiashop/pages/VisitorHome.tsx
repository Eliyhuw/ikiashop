import { ScrollView, View } from "react-native";
import { Logo, AppFrame, MarketplaceCatalog } from "../shared";
import { s } from "../shared";
import type { Screen, Product, Seller } from "../shared";

/** Accueil visiteur (non connecté) : catalogue . La barre de navigation (ou le bloc visiteur) est affichée par l'écran principal. */
export function VisitorHome({ navigate, onProductPress, onCartPress, onOpenSeller, cartCount, catalogProducts, catalogSellers }: { navigate: (screen: Screen) => void; onProductPress: (product: Product) => void; onCartPress: () => void; onOpenSeller: (seller: Seller) => void; cartCount: number; catalogProducts: Product[]; catalogSellers: Seller[] }) {
  return (
    <AppFrame>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
        <View style={s.topBar}>
          <Logo compact />
        </View>
        <MarketplaceCatalog onProductPress={onProductPress} onCartPress={onCartPress} onOpenSeller={onOpenSeller} cartCount={cartCount} catalogProducts={catalogProducts} catalogSellers={catalogSellers} />
      </ScrollView>
    </AppFrame>
  );
}
