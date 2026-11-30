import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { AppFrame, errorText } from "../shared";
import type { SellerArticle } from "../shared";
import { B } from "../shared/brand";
import { Card, Chip, GoldButton, LabeledInput, Loading, T } from "../shared/kit";
import { WheelPicker } from "../shared/wheel-picker";
import { ButtonRow } from "../shared/button-row";
import { RulesBox } from "../shared/report";
import { trpc } from "@/lib/trpc";
import { fs } from "../shared/responsive";

type CategoryRow = { id: number; name: string; subcategoryId: number | null; subcategoryName: string | null };
type TypeRow = { id: number; name: string };
type Photo = { uri: string; base64?: string }; // base64 renseigné = nouvelle photo à envoyer
const OFFERS = ["En vente", "Liquidation"] as const;

function ChipRow<V extends string | number>({ items, value, onChange }: { items: { id: V; label: string }[]; value: V | null; onChange: (id: V) => void }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{items.map((it) => <Chip key={String(it.id)} label={it.label} on={value === it.id} onPress={() => onChange(it.id)} />)}</View>;
}

/**
 * Création (article = null) ou modification d'un article du vendeur.
 * Mêmes champs que « Insérez un article » sur le site : type de produit, catégorie, sous-catégorie, nom, marque, code article,
 * quantité, en vente / liquidation, prix avant et après remise, description, frais d'expédition, disponibilité, 3 photos obligatoires.
 */
export function ArticleFormScreen({ article, onBack, onSaved }: { article: SellerArticle | null; onBack: () => void; onSaved: (message: string) => void }) {
  const utils = trpc.useUtils();
  const options = trpc.marketplace.articleFormOptions.useQuery(undefined, { retry: false });
  const [typeId, setTypeId] = useState<number | null>(article?.prodtypeId ?? null);
  const [categoryId, setCategoryId] = useState<number | null>(article?.categoryId ?? null);
  const [subId, setSubId] = useState<number | null>(article?.subcategoryId ?? null);
  const [name, setName] = useState(article?.name ?? "");
  const [brand, setBrand] = useState(article?.brand ?? "");
  const [code, setCode] = useState(article?.code ?? "");
  const [stock, setStock] = useState(article ? String(article.stock) : "");
  const [offer, setOffer] = useState<(typeof OFFERS)[number]>(article?.offer === "Liquidation" ? "Liquidation" : "En vente");
  const [previous, setPrevious] = useState(article ? String(article.previousPrice ?? article.price) : "");
  const [price, setPrice] = useState(article ? String(article.price) : "");
  const [description, setDescription] = useState(article?.description ?? "");
  const [shipping, setShipping] = useState(article?.shippingCharge != null ? String(article.shippingCharge) : "");
  const [available, setAvailable] = useState(article ? !["indisponible", "en rupture de stock"].includes((article.availability ?? "").trim().toLowerCase()) : true);
  const [photos, setPhotos] = useState<(Photo | null)[]>([article?.imageUrl, article?.image2Url, article?.image3Url].map((uri) => (uri ? { uri } : null)));
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);

  const done = (message: string) => { void utils.marketplace.sellerArticles.invalidate(); void utils.marketplace.products.invalidate(); onSaved(message); };
  const upload = trpc.marketplace.uploadArticleImage.useMutation();
  const create = trpc.marketplace.createArticle.useMutation({ onSuccess: () => done("Article ajouté") });
  const update = trpc.marketplace.updateArticle.useMutation({ onSuccess: () => done("Article modifié") });
  const busy = sending || create.isPending || update.isPending;

  const types = (options.data?.types ?? []) as unknown as TypeRow[];
  const grouped = useMemo(() => {
    const map = new Map<number, { id: number; name: string; subs: { id: number; name: string }[] }>();
    for (const row of (options.data?.categories ?? []) as unknown as CategoryRow[]) {
      const entry = map.get(row.id) ?? { id: row.id, name: row.name, subs: [] };
      if (row.subcategoryId && row.subcategoryName && !entry.subs.some((s) => s.id === row.subcategoryId)) entry.subs.push({ id: row.subcategoryId, name: row.subcategoryName });
      map.set(row.id, entry);
    }
    return [...map.values()];
  }, [options.data]);
  const subs = grouped.find((c) => c.id === categoryId)?.subs ?? [];

  // Photo : galerie, réduction à 1000 px (JPEG) ; elle n'est envoyée qu'à l'enregistrement.
  const pick = async (index: number) => {
    setFormError("");
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 1 });
      if (picked.canceled || !picked.assets[0]) return;
      const ctx = ImageManipulator.manipulate(picked.assets[0].uri);
      ctx.resize({ width: 1000 });
      const rendered = await ctx.renderAsync();
      const out = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
      if (!out.base64) return setFormError("Image illisible, essayez-en une autre.");
      setPhotos((list) => list.map((p, i) => (i === index ? { uri: out.uri, base64: out.base64 } : p)));
    } catch { setFormError("Impossible de charger cette image."); }
  };

  const [accepted, setAccepted] = useState(false);
  const save = async () => {
    setFormError(""); create.reset(); update.reset(); upload.reset();
    const num = (v: string) => Number(v.trim().replace(",", "."));
    const priceNum = num(price); const previousNum = num(previous); const stockNum = Number(stock); const shipNum = num(shipping);
    if (!article && !accepted) return setFormError("Acceptez les règles de la boutique pour publier un article.");
    if (!typeId) return setFormError("Choisissez le type de produit.");
    if (!categoryId) return setFormError("Choisissez une catégorie.");
    if (subs.length && !subId) return setFormError("Choisissez une sous-catégorie.");
    if (name.trim().length < 2) return setFormError("Indiquez le nom de l’article.");
    if (!brand.trim()) return setFormError("Indiquez la marque de l’article.");
    if (!article && !code.trim()) return setFormError("Indiquez le code article.");
    if (!article && code.trim().length > 10) return setFormError("Code article : 10 caractères maximum.");
    if (stock.trim() === "" || !Number.isInteger(stockNum) || stockNum < 0) return setFormError("La quantité doit être un nombre entier (0 ou plus).");
    if (previous.trim() === "" || !Number.isFinite(previousNum) || previousNum < 0) return setFormError("Indiquez le prix avant remise.");
    if (price.trim() === "" || !Number.isFinite(priceNum) || priceNum < 0) return setFormError("Indiquez le prix de vente (après remise).");
    if (!description.trim()) return setFormError("Indiquez la description de l’article.");
    if (description.trim().length > 255) return setFormError("Description : 255 caractères maximum.");
    if (shipping.trim() === "" || !Number.isFinite(shipNum) || shipNum < 0) return setFormError("Indiquez les frais d’expédition (0 si gratuits).");
    if (photos.some((p) => !p)) return setFormError("Les 3 photos sont obligatoires.");

    const data = {
      name: name.trim(), price: Math.round(priceNum), previousPrice: Math.round(previousNum), stock: stockNum, categoryId, subcategoryId: subId ?? 0,
      brand: brand.trim(), description: description.trim(), shippingCharge: Math.round(shipNum), available, prodtypeId: typeId, offer,
    };
    try {
      setSending(true);
      // Une requête par photo (évite une requête géante) ; les photos déjà en ligne (sans base64) sont conservées.
      const images: (string | null)[] = [];
      for (const photo of photos) {
        images.push(photo?.base64 ? (await upload.mutateAsync({ base64: photo.base64, mime: "image/jpeg" })).filename : null);
      }
      if (article) update.mutate({ id: article.id, ...data, images });
      else create.mutate({ ...data, code: code.trim(), images });
    } catch { /* l'erreur d'envoi s'affiche via upload.error */ }
    finally { setSending(false); }
  };
  const apiError = upload.error ?? create.error ?? update.error ?? options.error;

  return (
    <AppFrame>
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <MaterialIcons name="arrow-back" size={22} color={B.text} /><T style={{ fontWeight: "700" }}>Mes articles</T>
        </Pressable>
        <T style={{ fontSize: fs(26), fontWeight: "800" }}>{article ? "Modifier l’article" : "Insérez un article"}</T>
        {options.isLoading ? <Loading /> : null}

        <Card>
          <View style={{ gap: 14 }}>
            <WheelPicker label="Type de produit *" items={types.map((t) => ({ id: t.id, label: t.name }))} value={typeId} onChange={setTypeId} />
            <WheelPicker label="Catégorie *" items={grouped.map((c) => ({ id: c.id, label: c.name }))} value={categoryId} onChange={(id) => { setCategoryId(id); setSubId(null); }} />
            {categoryId && subs.length
              ? <WheelPicker key={categoryId} label="Sous-catégorie *" items={subs.map((sc) => ({ id: sc.id, label: sc.name }))} value={subId} onChange={setSubId} />
              : <T style={{ fontSize: fs(12) }}>{categoryId ? "Cette catégorie n’a pas de sous-catégorie." : "La sous-catégorie s’affiche après le choix de la catégorie."}</T>}
          </View>
          {!options.isLoading && !grouped.length ? <T style={{ fontSize: fs(12), marginTop: 8 }}>Aucune catégorie trouvée pour cette boutique.</T> : null}
        </Card>

        <LabeledInput label="Nom de l’article *" value={name} onChangeText={setName} placeholder="Entrez le nom de l’article" autoComplete="off" />
        <LabeledInput label="Marque de l’article *" value={brand} onChangeText={setBrand} placeholder="Entrez la marque de l’article" autoComplete="off" />
        {article
          ? <LabeledInput label="Code article" value={code} onChangeText={() => undefined} editable={false} />
          : <LabeledInput label="Code article * (10 caractères max.)" value={code} onChangeText={(v) => setCode(v.slice(0, 10))} placeholder="Entrez le code article" autoCapitalize="characters" autoComplete="off" />}
        <LabeledInput label="Quantité de l’article *" value={stock} onChangeText={setStock} keyboardType="numeric" placeholder="Quantité" />

        <Card>
          <T style={{ fontWeight: "800", marginBottom: 8 }}>En vente / liquidation *</T>
          <ChipRow items={OFFERS.map((o) => ({ id: o, label: o }))} value={offer} onChange={setOffer} />
        </Card>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><LabeledInput label="Prix avant remise *" value={previous} onChangeText={setPrevious} keyboardType="numeric" placeholder="0" /></View>
          <View style={{ flex: 1 }}><LabeledInput label="Prix de vente (après remise) *" value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="0" /></View>
        </View>
        <LabeledInput label={`Description * (${description.length}/255)`} value={description} onChangeText={(v) => setDescription(v.slice(0, 255))} multiline placeholder="Entrez la description de l’article" />
        <LabeledInput label="Frais d’expédition *" value={shipping} onChangeText={setShipping} keyboardType="numeric" placeholder="0" />

        <Card>
          <T style={{ fontWeight: "800", marginBottom: 8 }}>Disponibilité de l’article *</T>
          <ChipRow items={[{ id: "yes", label: "En Stock" }, { id: "no", label: "En rupture de Stock" }]} value={available ? "yes" : "no"} onChange={(v) => setAvailable(v === "yes")} />
        </Card>

        <Card>
          <T style={{ fontWeight: "800", marginBottom: 8 }}>Photos * (3 obligatoires)</T>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {photos.map((photo, i) => (
              <Pressable key={i} onPress={() => void pick(i)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`}
                style={{ flex: 1, aspectRatio: 1, borderWidth: 1, borderColor: B.text, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "#FFF" }}>
                {photo ? <Image source={{ uri: photo.uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                  : <><MaterialIcons name="add-a-photo" size={26} color={B.text} /><T style={{ fontSize: fs(12), fontWeight: "700" }}>Photo {i + 1}</T></>}
              </Pressable>
            ))}
          </View>
          {article ? <T style={{ fontSize: fs(12), marginTop: 8 }}>Touchez une photo pour la remplacer ; sinon l’actuelle est conservée.</T> : null}
        </Card>

        {!article ? <Card>
          <T style={{ fontWeight: "800", marginBottom: 6 }}>Règles de la boutique</T>
          <RulesBox />
          <Pressable onPress={() => setAccepted((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 }}>
            <MaterialIcons name={accepted ? "check-box" : "check-box-outline-blank"} size={24} color={B.text} />
            <T style={{ flex: 1, fontSize: fs(14) }}>J’ai lu et j’accepte ces règles</T>
          </Pressable>
        </Card> : null}

        {formError || apiError ? <T style={{ fontWeight: "700" }}>{formError || errorText(apiError!.message)}</T> : null}
        <ButtonRow
          primary={<GoldButton label={busy ? "Enregistrement…" : article ? "Enregistrer" : "Insérez"} icon="check" onPress={() => void save()} disabled={busy} />}
          secondary={<GoldButton label="Annuler" onPress={onBack} outline />} />
      </ScrollView>
    </AppFrame>
  );
}
