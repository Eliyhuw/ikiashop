# Ikiashop — guide local

## Prérequis

Node.js 20+, pnpm 9+ et un accès réseau à la base MySQL.

## Configuration

```bash
pnpm install
cp .env.example .env
```

Renseignez les variables `DB_HOST_IKIA`, `DB_PORT_IKIA`, `DB_NAME_IKIA`, `DB_USER_IKIA`, `DB_PASSWORD_IKIA`, éventuellement `DB_SSL_CA_IKIA`, ainsi que `LEGACY_PRODUCT_ASSET_BASE_URL` et `LEGACY_STORE_ASSET_BASE_URL`. Ne mettez jamais le dump SQL ni un mot de passe dans le code Expo.

## Démarrage

```bash
pnpm dev
```

Le serveur API écoute sur le port 3000 et Expo Web sur le port 8081. Le serveur expose le catalogue réel via `/api/trpc/marketplace.products` et `/api/trpc/marketplace.sellers`.

## Comportement sans connexion

Aucun produit, boutique, commande ou compte fictif n’est injecté. En cas d’erreur MySQL, l’application affiche un état d’erreur explicite. Les URL d’images proviennent des deux variables d’assets. Pour ikiamp.vercel.app, utilisez `/admin/productimages` pour les produits et `/admin/imgboutique` pour les boutiques.
