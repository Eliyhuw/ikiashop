import { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { FTextInput as TextInput } from "../shared/fonts";
import { AppFrame, errorText } from "../shared";
import type { Screen, SellerArticle } from "../shared";
import { B } from "../shared/brand";
import { Card, Chip, ConfirmModal, Empty, GoldButton, Loading, PageHeader, T, kit } from "../shared/kit";
import { trpc } from "@/lib/trpc";
import { fs } from "../shared/responsive";

const FILTERS = ["Tous", "En stock", "Rupture", "Masqués"] as const;
const money = (value: number) => `${Number(value).toLocaleString("fr-FR")} DHS`;
const isHidden = (a: SellerArticle) => ["indisponible", "en rupture de stock"].includes((a.availability ?? "").trim().toLowerCase());

/** Liste réelle des articles du vendeur (base de données) avec modification et suppression. */
export function SellerArticlesScreen({ navigate, onEdit, onToast }: { navigate: (screen: Screen) => void; onEdit: (article: SellerArticle | null) => void; onToast: (message: string) => void }) {
  const utils = trpc.useUtils();
  const list = trpc.marketplace.sellerArticles.useQuery(undefined, { retry: false });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Tous");
  const [toDelete, setToDelete] = useState<SellerArticle | null>(null);
  const remove = trpc.marketplace.deleteArticle.useMutation({
    onSuccess: (result) => {
      setToDelete(null);
      void utils.marketplace.sellerArticles.invalidate(); void utils.marketplace.products.invalidate();
      onToast(result.archived ? "Article masqué (il figure dans des commandes)" : "Article supprimé");
    },
  });
  const all = (list.data ?? []) as unknown as SellerArticle[];
  const matches = (a: SellerArticle) => {
    if (filter === "En stock" && !(a.stock > 0 && !isHidden(a))) return false;
    if (filter === "Rupture" && a.stock > 0) return false;
    if (filter === "Masqués" && !isHidden(a)) return false;
    return `${a.name} ${a.code} ${a.categoryName ?? ""}`.toLowerCase().includes(search.trim().toLowerCase());
  };
  const visible = all.filter(matches);
  const countFor = (item: (typeof FILTERS)[number]) => item === "Tous" ? all.length : item === "En stock" ? all.filter((a) => a.stock > 0 && !isHidden(a)).length : item === "Rupture" ? all.filter((a) => a.stock <= 0).length : all.filter(isHidden).length;

  return (
    <AppFrame>
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <PageHeader eyebrow="Espace vendeur" title="Mes articles" subtitle={list.isLoading ? "Chargement…" : `${all.length} article${all.length > 1 ? "s" : ""} au total · ${visible.length} affiché${visible.length > 1 ? "s" : ""}`} />
        <GoldButton label="Ajouter une catégorie / sous-catégorie" icon="add" outline onPress={() => navigate("sellerCategories")} />
        <View style={{ height: 10 }} />
        <GoldButton label="Nouvel article" icon="add" onPress={() => onEdit(null)} />
        <View style={{ height: 14 }} />
        <TextInput value={search} onChangeText={setSearch} placeholder="Rechercher un article" placeholderTextColor="rgba(0,0,0,0.45)" style={kit.input} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 12 }}>
          {FILTERS.map((item) => <Chip key={item} label={`${item} (${countFor(item)})`} on={filter === item} onPress={() => setFilter(item)} />)}
        </View>
        {list.isLoading ? <Loading /> : null}
        {list.error ? <Empty text={errorText(list.error.message)} /> : null}
        {!list.isLoading && !list.error && visible.length === 0 ? <Empty text={all.length === 0 ? "Aucun article pour le moment. Ajoutez le premier." : "Aucun article dans ce filtre."} /> : null}
        {visible.map((a) => (
          <Card key={a.id}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ width: 72, height: 72, backgroundColor: B.goldSoft, overflow: "hidden" }}>
                {a.imageUrl ? <Image source={{ uri: a.imageUrl }} style={{ width: 72, height: 72 }} resizeMode="cover" /> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontWeight: "800" }} numberOfLines={2}>{a.name}</T>
                <T style={{ fontSize: fs(13) }}>{a.categoryName ?? "Sans catégorie"} · {a.code}</T>
                <T style={{ fontWeight: "800" }}>{money(a.price)}{a.previousPrice && a.previousPrice > a.price ? `  (avant ${money(a.previousPrice)})` : ""}</T>
                <T style={{ fontSize: fs(13) }}>Stock : {a.stock}{a.stock <= 0 ? " · rupture" : ""}{isHidden(a) ? " · masqué" : ""}</T>
              </View>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
              <View style={{ flex: 1, marginRight: 40 }}><GoldButton label="Modifier" icon="edit" small onPress={() => onEdit(a)} /></View>
              <View style={{ minWidth: 130 }}><GoldButton label="Supprimer" icon="delete-outline" small outline onPress={() => { remove.reset(); setToDelete(a); }} /></View>
            </View>
          </Card>
        ))}
      </ScrollView>
      <ConfirmModal visible={Boolean(toDelete)} title="Supprimer cet article ?" confirmLabel="Supprimer" busy={remove.isPending}
        text={remove.error ? errorText(remove.error.message) : `« ${toDelete?.name ?? ""} » sera retiré de votre boutique. S’il figure déjà dans des commandes, il sera seulement masqué pour garder l’historique.`}
        onConfirm={() => toDelete && remove.mutate({ id: toDelete.id })} onCancel={() => setToDelete(null)} />
    </AppFrame>
  );
}
