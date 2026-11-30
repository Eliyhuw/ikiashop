import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppFrame, errorText } from "../shared";
import type { Screen } from "../shared";
import { B } from "../shared/brand";
import { Card, Empty, GoldButton, LabeledInput, Loading, PageHeader, T } from "../shared/kit";
import { WheelPicker } from "../shared/wheel-picker";
import { trpc } from "@/lib/trpc";
import { fs } from "../shared/responsive";

type Row = { id: number; name: string; subcategoryId: number | null; subcategoryName: string | null };
type Group = { id: number; name: string; subs: string[] };

/** Champs de sous-catégories : une ligne par sous-catégorie, avec « + » pour en ajouter et la corbeille pour en retirer. */
function SubFields({ values, onChange }: { values: string[]; onChange: (next: string[]) => void }) {
  return (
    <View style={{ gap: 8 }}>
      {values.map((value, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <LabeledInput label={`Sous-catégorie ${i + 1}`} value={value} placeholder="Nom de la sous-catégorie" autoComplete="off"
              onChangeText={(text) => onChange(values.map((v, j) => (j === i ? text : v)))} />
          </View>
          {values.length > 1 ? (
            <Pressable onPress={() => onChange(values.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel="Retirer cette sous-catégorie"
              style={{ height: 48, width: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: B.gold}}>
              <MaterialIcons name="delete-outline" size={22} color={B.text} />
            </Pressable>
          ) : null}
        </View>
      ))}
      <GoldButton label="Ajouter une autre sous-catégorie" icon="add" small outline onPress={() => onChange([...values, ""])} />
    </View>
  );
}

/** Création de catégories et de sous-catégories par le vendeur. Accessible depuis « Mes articles ». */
export function SellerCategoriesScreen({ navigate, onToast }: { navigate: (screen: Screen) => void; onToast: (message: string) => void }) {
  const utils = trpc.useUtils();
  const mine = trpc.marketplace.myCategories.useQuery(undefined, { retry: false });
  const refresh = () => {
    void utils.marketplace.myCategories.invalidate();
    void utils.marketplace.articleFormOptions.invalidate(); // le formulaire d'article voit tout de suite les nouveautés
    void utils.marketplace.categories.invalidate();
  };

  const groups = useMemo<Group[]>(() => {
    const map = new Map<number, Group>();
    for (const row of (mine.data ?? []) as unknown as Row[]) {
      const entry = map.get(row.id) ?? { id: row.id, name: row.name, subs: [] };
      if (row.subcategoryName && !entry.subs.includes(row.subcategoryName)) entry.subs.push(row.subcategoryName);
      map.set(row.id, entry);
    }
    return [...map.values()];
  }, [mine.data]);

  // 1) Nouvelle catégorie (avec ou sans sous-catégories)
  const [name, setName] = useState("");
  const [subs, setSubs] = useState<string[]>([""]);
  const [error1, setError1] = useState("");
  const create = trpc.marketplace.createCategory.useMutation({
    onSuccess: (result) => {
      setName(""); setSubs([""]); refresh();
      onToast(result.subcategories ? `Catégorie créée avec ${result.subcategories} sous-catégorie${result.subcategories > 1 ? "s" : ""}` : "Catégorie créée");
    },
  });
  const submitCategory = () => {
    setError1(""); create.reset();
    if (name.trim().length < 2) return setError1("Indiquez le nom de la catégorie.");
    create.mutate({ name: name.trim(), subcategories: subs.map((s) => s.trim()).filter(Boolean) });
  };

  // 2) Sous-catégories à ajouter à une catégorie existante
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [extra, setExtra] = useState<string[]>([""]);
  const [error2, setError2] = useState("");
  const add = trpc.marketplace.addSubcategories.useMutation({
    onSuccess: (result) => { setExtra([""]); refresh(); onToast(`${result.added} sous-catégorie${result.added > 1 ? "s" : ""} ajoutée${result.added > 1 ? "s" : ""}`); },
  });
  const submitSubs = () => {
    setError2(""); add.reset();
    const names = extra.map((s) => s.trim()).filter(Boolean);
    if (!categoryId) return setError2("Choisissez la catégorie.");
    if (!names.length) return setError2("Indiquez au moins une sous-catégorie.");
    add.mutate({ categoryId, names });
  };

  return (
    <AppFrame>
      <ScrollView style={{ flex: 1, backgroundColor: B.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => navigate("sellerArticles")} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <MaterialIcons name="arrow-back" size={22} color={B.text} /><T style={{ fontWeight: "700" }}>Mes articles</T>
        </Pressable>
        <PageHeader eyebrow="Espace vendeur" title="Catégories" subtitle="Créez une catégorie, avec ou sans sous-catégories." />

        <Card>
          <T style={{ fontWeight: "800", fontSize: fs(17), marginBottom: 10 }}>Nouvelle catégorie</T>
          <View style={{ gap: 10 }}>
            <LabeledInput label="Nom de la catégorie *" value={name} onChangeText={setName} placeholder="Ex. Huiles et cosmétiques" autoComplete="off" />
            <T style={{ fontSize: fs(13) }}>Sous-catégories (facultatif) : laissez vide pour créer seulement la catégorie.</T>
            <SubFields values={subs} onChange={setSubs} />
            {error1 || create.error ? <T style={{ fontWeight: "700" }}>{error1 || errorText(create.error!.message)}</T> : null}
            <GoldButton label={create.isPending ? "Création…" : subs.some((s) => s.trim()) ? "Créer la catégorie et ses sous-catégories" : "Créer la catégorie"} icon="check" onPress={submitCategory} disabled={create.isPending} />
          </View>
        </Card>

        <Card>
          <T style={{ fontWeight: "800", fontSize: fs(17), marginBottom: 10 }}>Ajouter des sous-catégories à une catégorie existante</T>
          {groups.length ? (
            <View style={{ gap: 10 }}>
              <WheelPicker label="Catégorie *" items={groups.map((g) => ({ id: g.id, label: g.name }))} value={categoryId} onChange={setCategoryId} />
              <SubFields values={extra} onChange={setExtra} />
              {error2 || add.error ? <T style={{ fontWeight: "700" }}>{error2 || errorText(add.error!.message)}</T> : null}
              <GoldButton label={add.isPending ? "Ajout…" : "Ajouter les sous-catégories"} icon="check" onPress={submitSubs} disabled={add.isPending} />
            </View>
          ) : <T style={{ fontSize: fs(13) }}>Créez d’abord une catégorie ci-dessus.</T>}
        </Card>

        <T style={{ fontWeight: "800", fontSize: fs(17), marginTop: 6 }}>Mes catégories</T>
        {mine.isLoading ? <Loading /> : null}
        {mine.error ? <Empty text={errorText(mine.error.message)} /> : null}
        {!mine.isLoading && !mine.error && !groups.length ? <Empty text="Aucune catégorie pour le moment." /> : null}
        {groups.map((g) => (
          <Card key={g.id}>
            <T style={{ fontWeight: "800" }}>{g.name}</T>
            <T style={{ fontSize: fs(13), marginTop: 2 }}>{g.subs.length ? g.subs.join(" · ") : "Aucune sous-catégorie"}</T>
          </Card>
        ))}
      </ScrollView>
    </AppFrame>
  );
}
