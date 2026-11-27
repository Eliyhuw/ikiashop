# Analyse de la base Trustme/MariaDB fournie

## Tables retenues pour l’application mobile

- `users` : comptes clients, avec `contactno`, mot de passe hashé, nom et adresses de livraison.
- `table_admin_boutique` : comptes boutiques/vendeurs, avec `namestore`, `phone`, `phone1`, adresse, frais de livraison et `telegram_chat_id`.
- `admin` : informations historiques de boutique utilisées par les produits existants (`namestore`, `phone`, `image`, `detail`).
- `products` : catalogue principal, relié implicitement au vendeur par `adminid`, à `categoryid`, `subCategory` et `prodtypeId`.
- `category` et `subcategory` : catégories et sous-catégories.
- `orders` : lignes de commande ; le regroupement se fait par `codeOrdre`, avec `userId`, `adminId`, `productId`, `juiceid`, quantité, mode et statut.
- `ordertrackhistory` : historique des changements de statut.
- `wishlist` et `productreviews` : favoris et avis produit.

## Adaptation prévue

Le panier reste local dans l’application jusqu’au checkout, car le dump ne contient pas de table panier. Au checkout, l’API crée une ou plusieurs lignes dans `orders` avec le même `codeOrdre` et impose `paymentMethod = 'livraison'`. Les données d’adresse viennent du compte `users` et/ou du formulaire de livraison.

Le catalogue mobile sera alimenté par `products` et enrichi par les noms de `admin`/`table_admin_boutique`, les catégories et sous-catégories. Les disponibilités, prix, images et frais de livraison seront lus depuis la base au lieu des données fictives.

Les endpoints prévus sont : catalogue, produit détaillé, catégories, vendeurs, connexion client par téléphone, connexion vendeur par téléphone/identifiant, création de commande à la livraison, commandes client, commandes vendeur, changement de statut et historique de suivi.

Les notifications Telegram nécessitent encore un service/API Telegram et un secret de bot ; le champ `telegram_chat_id` est déjà présent côté boutique. En l’absence de ce secret, l’API enregistrera la commande et retournera une notification locale/en attente sans exposer de mot de passe.

## Points à sécuriser avant connexion réelle

- Ne pas utiliser les mots de passe visibles dans le dump comme secrets de production.
- Fournir la connexion DB via une variable secrète (`TRUSTME_DATABASE_URL` ou `DATABASE_URL`), jamais dans le code ou le ZIP.
- Vérifier les relations historiques sans clés étrangères (`products.adminid`, `orders.adminId`) avant les requêtes de production.
- Les données de `admin`, `table_admin_boutique` et `users` contiennent des informations personnelles ; les réponses API ne doivent jamais retourner les mots de passe.
