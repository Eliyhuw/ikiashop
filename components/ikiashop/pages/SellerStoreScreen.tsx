import { useState, useRef } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { Text, ButtonText, Icon, ScreenHeader, AppFrame, MarketplaceProductCard } from "../shared";
import { C, s } from "../shared";
import type { Product, Seller } from "../shared";

export function SellerStoreScreen({ seller, products, onBack, onProductPress }: { seller: Seller; products: Product[]; onBack: () => void; onProductPress: (product: Product) => void }) {
  const scrollRef = useRef<ScrollView>(null); const [productsOffset, setProductsOffset] = useState(0); const [activeSubcategory, setActiveSubcategory] = useState("Toutes");
  const subcategories = Array.from(new Set(products.map((item) => item.subcategory).filter(Boolean)));
  const visibleProducts = activeSubcategory === "Toutes" ? products : products.filter((item) => item.subcategory === activeSubcategory);
  const banner = seller.bannerUrl || products.find((item) => item.imageUrl)?.imageUrl || seller.logoUrl;
  return <AppFrame><ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
    <ScreenHeader title="Boutique" eyebrow="Découvrir" onBack={onBack} />
    <View style={s.storeHero}>{banner ? <Image source={{ uri: banner }} style={s.storeHeroImage} resizeMode="cover" /> : <View style={[s.storeHeroImage, { backgroundColor: seller.color }]} />}<View style={s.storeHeroWash} /><View style={s.storeHeroCopy}><View style={s.storeAvatar}>{seller.logoUrl ? <Image source={{ uri: seller.logoUrl }} style={s.storeAvatarImage} resizeMode="cover" /> : <Text style={s.storeAvatarText}>{seller.initials}</Text>}</View><Text style={s.storeEyebrow}>BOUTIQUE INDÉPENDANTE</Text><Text style={s.storeHeroName}>{seller.name}</Text><Text style={s.storeHeroSpecialty}>{seller.specialty}</Text><Pressable accessibilityRole="button" onPress={() => scrollRef.current?.scrollTo({ y: productsOffset, animated: true })} style={({ pressed, hovered }) => [s.storeCta, (pressed || hovered) && s.primaryHover]}><ButtonText style={s.storeCtaText}>Découvrir les produits</ButtonText><Icon name="arrow-downward" size={17} color="#FFFFFF" /></Pressable></View></View>
    <View onLayout={(event) => setProductsOffset(event.nativeEvent.layout.y)} style={s.storeSection}><View style={s.storeSectionHeading}><View><Text style={s.storeSectionEyebrow}>LA BOUTIQUE</Text><Text style={s.storeSectionTitle}>Articles par catégorie</Text></View><Text style={s.storeCount}>{products.length} article{products.length === 1 ? "" : "s"}</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.subcategoryRow}><Pressable onPress={() => setActiveSubcategory("Toutes")} style={({ pressed, hovered }) => [s.storeSubcategoryChip, activeSubcategory === "Toutes" && s.storeCategoryActive, (pressed || hovered) && s.primaryHover]}><ButtonText style={[s.storeSubcategoryText, activeSubcategory === "Toutes" && s.storeCategoryActiveText]}>Toutes</ButtonText></Pressable>{subcategories.map((name) => <Pressable key={name} onPress={() => setActiveSubcategory(name)} style={({ pressed, hovered }) => [s.storeSubcategoryChip, activeSubcategory === name && s.storeCategoryActive, (pressed || hovered) && s.primaryHover]}><ButtonText style={[s.storeSubcategoryText, activeSubcategory === name && s.storeCategoryActiveText]}>{name}</ButtonText></Pressable>)}</ScrollView>
      {visibleProducts.length ? <View style={s.marketGrid}>{visibleProducts.map((product) => <MarketplaceProductCard key={product.id} product={product} onPress={() => onProductPress(product)} />)}</View> : <Text style={s.emptyText}>Aucun article disponible dans cette catégorie.</Text>}
    </View>
  </ScrollView></AppFrame>;
}
