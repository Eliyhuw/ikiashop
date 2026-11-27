# Ikiashop — application Expo / React Native dynamique

Ikiashop est une marketplace mobile au design crème, charbon et safran. Le catalogue, la liste des boutiques, les catégories, les stocks et les images sont chargés depuis la base MySQL legacy via le serveur tRPC.

## Installation et lancement

```bash
pnpm install
cp .env.example .env
# renseigner les variables MySQL et LEGACY_ASSET_BASE_URL dans .env
pnpm dev
```

Ouvrir ensuite `http://localhost:8081`. Les variables de connexion restent côté serveur et ne sont jamais incluses dans le bundle Expo.

## Données réelles et images

Le serveur lit `table_admin_boutique`, `admin`, `products`, `category` et `subcategory`. Les valeurs de démonstration ont été retirées du catalogue. `LEGACY_PRODUCT_ASSET_BASE_URL` pointe vers le dossier des produits et `LEGACY_STORE_ASSET_BASE_URL` vers le dossier des logos boutiques. Pour le site actuel : `https://ikiamp.vercel.app/admin/productimages` et `https://ikiamp.vercel.app/admin/imgboutique`. Les noms sont nettoyés et encodés automatiquement.

Si la base ou l’URL des assets est indisponible, l’interface affiche un état vide/erreur au lieu de réintroduire des données fictives.

## Vérifications

```bash
pnpm check
pnpm lint
pnpm test
```
