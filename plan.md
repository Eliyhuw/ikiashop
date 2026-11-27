# Ikiashop — plan de démo Expo

## Objectif

Construire une démo mobile Expo/React Native fidèle aux maquettes fournies, entièrement autonome et alimentée par des données fictives locales. L’application doit permettre de parcourir les scénarios visiteur, client et vendeur sans compte réel, API métier, paiement ni stockage distant.

## Approche d’implémentation

- Utiliser le starter Expo Router / React Native / TypeScript fourni, sans changer de framework.
- Garder un écran racine interactif piloté par un état local de navigation pour rendre la démo immédiatement visible dans Expo Web et Expo Go.
- Organiser l’expérience en trois parcours : visiteur (accueil, connexion, inscription), client (accueil connecté, profil/commandes) et vendeur (connexion, dashboard, ajout d’article, commandes, articles/stock).
- Utiliser des données internes typées : produits, commandes, statistiques et vendeur de démonstration.
- Simuler les actions de connexion, inscription, ajout d’article et mise à jour de statut avec de petits retours visuels locaux, sans appeler l’API du starter.
- Conserver l’API et les adaptateurs générés par le starter intacts afin de permettre leur branchement ultérieur.

## Design

### Design Movement

- **Éditorial chaleureux** (0,07) : commerce mobile humain, blocs asymétriques et typographie expressive.
- **Minimalisme utilitaire** (0,08) : écrans blancs, navigation dense et priorité aux données.
- **Marché solaire** (0,05) : palette crème, noir charbon et jaune safran, avec touches pastel pour les catégories.

Choix : **Marché solaire**.

### Core Principles

1. Une interface claire et tactile, pensée pour le portrait et l’usage à une main.
2. Des surfaces crème et blanches qui laissent les informations respirer.
3. Le jaune safran est réservé aux actions et aux signaux de marque.
4. Les badges et cartes rendent les statuts lisibles sans dépendre d’une API.

### Color Philosophy

Le fond ivoire rappelle le papier et les maquettes originales, le charbon apporte la confiance et le contraste, et le safran évoque l’énergie commerciale d’Ikiashop. Les pastels servent à distinguer les univers produit et les statuts vendeur sans surcharger l’écran.

### Layout Paradigm

Chaque vue est composée d’un en-tête compact, d’un contenu vertical à cartes et d’une barre de navigation basse. Les appels à l’action sont larges, proches du pouce et isolés dans des blocs contrastés plutôt que centrés dans une grille.

### Signature Elements

- Wordmark « ikia » charbon + « shop » safran.
- Cartes arrondies ivoire/blanc avec ombres très douces et bordures fines.
- Pastilles de statut et icônes linéaires safran/vert/rose.

### Interaction Philosophy

Toute action de démo doit produire un résultat immédiat : changement de parcours, ajout visuel d’article, filtre de commandes ou message toast local. Les formulaires restent simples et tolérants : ils montrent l’intention produit sans valider de vraies données.

### Animation

Transitions courtes et discrètes, opacités et micro-déplacements uniquement si compatibles avec React Native Web. Pas de dépendance à une animation lourde pour garder la démo fluide dans Expo Go.

### Typography System

Titres en système sans-serif semi-bold, taille 24–32 ; titres de section 16–18 ; textes secondaires 12–14 ; prix et chiffres en semi-bold ou bold. Les titres utilisent des retours à la ligne courts comme dans la maquette.

### Brand Essence

Une marketplace mobile accessible qui transforme la découverte de produits essentiels en parcours simple et humain. **Chaleureuse, directe, rassurante.**

### Brand Voice

- CTA : « Découvrir les essentiels »
- Microcopy : « Vos commandes, sans détour. »

### Wordmark & Logo

Le wordmark « ikiashop » conserve une casse basse, avec « ikia » en charbon et « shop » en safran. L’icône de démo utilise deux sacs colorés stylisés en caractères et formes natives afin de rester autonome sans asset externe.

### Signature Brand Color

Safran Ikiashop : `#F0B437`.

## Structure projet

- `app/(tabs)/index.tsx` : expérience complète de démonstration et état de navigation local.
- `app/_layout.tsx` : providers Expo existants et route racine.
- `assets/images/*` : identité native Expo existante, conservée pour les builds.
- `plan.md` / `TODO.md` : décisions de conception et suivi des résultats.
- `GUIDE_LOCAL.md` : instructions pour installer et lancer en local.

## Contraintes

Aucune API métier, authentification réelle ou connexion vendeur réelle dans cette version. Le projet doit rester lançable avec les dépendances déjà installées et être exportable en ZIP.
