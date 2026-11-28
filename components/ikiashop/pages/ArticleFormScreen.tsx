import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppFrame, errorText } from "../shared";
import type { SellerArticle } from "../shared";
import { B } from "../shared/brand";
import { Card, Chip, GoldButton, LabeledInput, Loading, T } from "../shared/kit";
import { trpc } from "@/lib/trpc";

type CategoryRow = { id: number; name: string; subcategoryId: number | null; subcategoryName: string | null };

/** Création (article = null) ou modification d'un article du vendeur. */
export function ArticleFormScreen({ article, onBack, onSaved }: { article: SellerArticle | null; onBack: () => void; onSaved: (message: string) => void }) {
  const utils = trpc.useUtils();
  const categories = trpc.marketplace.categories.useQuery(undefined, { retry: false });
  const [name, setName] = useState(article?.name ?? "");
  const [price, setPrice] = useState(article ? String(article.price) : "");
  const [previous, setPrevious] = useState(article?.previousPrice && article.previousPrice > article.price ? String(article.previousPrice) : "");
  const [stock, setStock] = useState(article ? String(article.stock) : "");
  const [brand, setBrand] = useState(article?.brand ?? "");
  const [description, setDescription] = useState(article?.description ?? "");
  const [categoryId, setCategoryId] = useState<number | null>(article?.categoryId ?? null);
  const [subId, setSubId] = useState<number | null>(article?.subcategoryId ?? null);
  const [available, setAvailable] = useState(article ? (article.availability ?? "") !== "Indisponible" : true);
  const [formError, setFormError] = useState("");

  const done = (message: string) => { void utils.marketplace.sellerArticles.invalidate(); void utils.marketplace.products.invalidate(); onSaved(message); };
  const create = trpc.marketplace.createArticle.useMutation({ onSuccess: () => done("Article ajouté") });
  const update = trpc.marketplace.updateArticle.useMutation({ onSuccess: () => done("Article modifié") });
  const busy = create.isPending || update.isPending;

  const grouped = useMemo(() => {
    const map = new Map<number, { id: number; name: string; subs: { id: number; name: string }[] }>();
    for (const row of (categories.data ?? []) as unknown as CategoryRow[]) {
      const entry = map.get(row.id) ?? { id: row.id, name: row.name, subs: [] };
      if (row.subcategoryId && row.subcategoryName && !entry.subs.some((s) => s.id === row.subcategoryId)) entry.subs.push({ id: row.subcategoryId, name: row.subcategoryName });
      map.set(row.id, entry);
    }
    return [...map.values()];
  }, [categories.data]);
  const subs = grouped.find((c) => c.id === categoryId)?.subs ?? [];

  const save = () => {
    setFormError(""); create.reset(); update.reset();
    const priceNum = Number(price.replace(",", ".")); const stockNum = Number(stock);
    if (name.trim().length < 2) return setFormError("Indiquez le nom de l’article.");
    if (!Number.isFinite(priceNum) || priceNum < 0 || price.trim() === "") return setFormError("Indiquez un prix valide.");
    if (!Number.isInteger(stockNum) || stockNum < 0) return setFormError("Le stock doit être un nombre entier (0 ou plus).");
    if (!categoryId) return setFormError("Choisissez une catégorie.");
    const previousNum = previous.trim() ? Number(previous.replace(",", ".")) : null;
    const data = { name: name.trim(), price: Math.round(priceNum), previousPrice: previousNum !== null && Number.isFinite(previousNum) ? Math.round(previousNum) : null, stock: stockNum, categoryId, subcategoryId: subId, brand: brand.trim(), description: description.trim(), available };
    if (article) update.mutate({ id: article.id, ...data }); else create.mutate(data);
  };
  const apiError = create.error ?? update.error;

  return (
    <AppFrame>
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <MaterialIcons name="arrow-back" size={22} color={B.text} /><T style={{ fontWeight: "700" }}>Mes articles</T>
        </Pressable>
        <T style={{ fontSize: 26, fontWeight: "800" }}>{article ? "Modifier l’article" : "Nouvel article"}</T>
        <LabeledInput label="Nom de l’article *" value={name} onChangeText={setName} placeholder="Ex. Huile d’argan 100 ml" />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><LabeledInput label="Prix (DHS) *" value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="0" /></View>
          <View style={{ flex: 1 }}><LabeledInput label="Ancien prix" value={previous} onChangeText={setPrevious} keyboardType="numeric" placeholder="Facultatif" /></View>
        </View>
        <LabeledInput label="Stock disponible *" value={stock} onChangeText={setStock} keyboardType="numeric" placeholder="0" />
        <LabeledInput label="Marque" value={brand} onChangeText={setBrand} placeholder="Facultatif" />
        <LabeledInput label="Description" value={description} onChangeText={setDescription} multiline placeholder="Décrivez l’article" />

        <Card>
          <T style={{ fontWeight: "800", marginBottom: 8 }}>Catégorie *</T>
          {categories.isLoading ? <Loading /> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {grouped.map((c) => <Chip key={c.id} label={c.name} on={categoryId === c.id} onPress={() => { setCategoryId(c.id); setSubId(null); }} />)}
          </View>
          {subs.length ? <>
            <T style={{ fontWeight: "800", marginVertical: 8 }}>Sous-catégorie</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {subs.map((sc) => <Chip key={sc.id} label={sc.name} on={subId === sc.id} onPress={() => setSubId(subId === sc.id ? null : sc.id)} />)}
            </View>
          </> : null}
        </Card>

        <Card>
          <T style={{ fontWeight: "800", marginBottom: 8 }}>Visibilité dans la boutique</T>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Visible" on={available} onPress={() => setAvailable(true)} />
            <Chip label="Masqué" on={!available} onPress={() => setAvailable(false)} />
          </View>
        </Card>
        <T style={{ fontSize: 13 }}>Les photos ne se téléversent pas encore depuis l’application : les photos existantes sont conservées.</T>

        {formError || apiError ? <T style={{ fontWeight: "700" }}>{formError || errorText(apiError!.message)}</T> : null}
        <GoldButton label={busy ? "Enregistrement…" : article ? "Enregistrer les modifications" : "Ajouter l’article"} icon="check" onPress={save} disabled={busy} />
        <GoldButton label="Annuler" onPress={onBack} outline />
      </ScrollView>
    </AppFrame>
  );
}
