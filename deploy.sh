#!/usr/bin/env bash
# Usage : ./deploy.sh        -> zip le plus récent + API + app
#         ./deploy.sh api    -> zip + API seulement
#         ./deploy.sh app    -> zip + app (EAS Update) seulement
set -euo pipefail
cd ~/EliyhuwGithub/ikiashop
MODE="${1:-all}"

ZIP="$(ls -t ~/Téléchargements/ikiashop_*.zip | head -1)"
echo "→ Décompression de $ZIP"
unzip -o "$ZIP" -d .

if [ "$MODE" != "app" ]; then
  echo "→ Build de l'API"
  pnpm build:api
  echo "→ Déploiement (sans promotion)"
  URL="$(npx vercel deploy --prod --skip-domain | tail -1)"
  echo "   Déploiement : $URL"
  echo "→ Vérification des boutiques"
  COUNT="$(npx vercel curl /api/trpc/marketplace.sellers --deployment "$URL" | grep -o '"name"' | wc -l)"
  echo "   Boutiques trouvées : $COUNT"
  [ "$COUNT" -gt 0 ] || { echo "✗ Aucune boutique : je ne promeus pas."; exit 1; }
  echo "→ Promotion"
  npx vercel promote "$URL"
fi

if [ "$MODE" != "api" ]; then
  echo "→ Publication de l'app"
  npx eas update --branch preview --environment preview --message "$(basename "$ZIP" .zip)"
fi
echo "✓ Terminé. Ferme complètement Expo Go et rouvre-le deux fois."
