/** Politique de confidentialité publique (servie sur /api/privacy). À relire et adapter à votre situation réelle avant publication. */
const CONTACT = "eliyhuwyaacub@hotmail.com";

export const privacyPolicyHtml = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Politique de confidentialité – Ikiashop</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;padding:24px;line-height:1.6;color:#000;background:#F6F0E5}h1{font-size:26px}h2{font-size:18px;margin-top:28px}a{color:#000}</style></head>
<body>
<h1>Politique de confidentialité – Ikiashop</h1>
<p>Dernière mise à jour : novembre 2026. Ikiashop est une application de marketplace qui met en relation des clients et des boutiques. Cette page explique quelles données sont collectées et comment elles sont utilisées.</p>

<h2>Données collectées</h2>
<p><strong>Clients :</strong> nom, numéro de téléphone, adresse et ville de livraison, identifiant de connexion, mot de passe (conservé sous forme chiffrée), historique des commandes.</p>
<p><strong>Vendeurs :</strong> identifiant, mot de passe (chiffré), nom et présentation de la boutique, téléphone, adresse, frais de livraison, photo de la boutique, articles publiés (textes et photos) et commandes reçues.</p>
<p><strong>Signalements :</strong> lorsque vous signalez un article, le motif, votre commentaire éventuel et la date sont enregistrés.</p>

<h2>Utilisation</h2>
<p>Ces données servent uniquement à créer et gérer votre compte, traiter et livrer les commandes, permettre aux boutiques de publier leurs articles, vous contacter au sujet d’une commande et modérer les contenus signalés. Nous ne faisons aucune publicité ciblée et nous ne vendons pas vos données.</p>

<h2>Partage</h2>
<p>Quand vous passez commande, la boutique concernée reçoit votre nom, votre téléphone et votre adresse pour préparer et livrer la commande. Les photos sont hébergées chez un prestataire de stockage d’images, et les données sont stockées sur des serveurs d’hébergement. Ces prestataires n’utilisent pas vos données pour leurs propres besoins.</p>

<h2>Suivi</h2>
<p>L’application n’utilise pas d’outil de suivi publicitaire.</p>

<h2>Conservation et suppression</h2>
<p>Vous pouvez supprimer votre compte à tout moment depuis l’application (Profil, onglet Aide ou Compte, « Supprimer mon compte »). Les données du compte sont alors effacées. Pour une boutique ayant déjà reçu des commandes, l’historique de ces commandes est conservé sans vos informations personnelles, afin de respecter les obligations de conservation et de ne pas perturber les clients concernés.</p>

<h2>Vos droits</h2>
<p>Vous pouvez demander l’accès à vos données, leur correction ou leur suppression, conformément à la loi marocaine n° 09-08 relative à la protection des personnes physiques à l’égard du traitement des données à caractère personnel. Écrivez-nous à <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>

<h2>Contenus et signalements</h2>
<p>Les articles publiés par les boutiques doivent respecter les règles de la plateforme. Vous pouvez signaler un article depuis sa fiche ou nous écrire. Les contenus qui enfreignent les règles sont retirés.</p>

<h2>Enfants</h2>
<p>L’application ne s’adresse pas aux enfants de moins de 13 ans et ne collecte pas sciemment leurs données.</p>

<h2>Modifications</h2>
<p>Cette politique peut évoluer ; la date de mise à jour figure en haut de la page.</p>

<h2>Contact</h2>
<p><a href="mailto:${CONTACT}">${CONTACT}</a></p>
</body></html>`;

/** Page d'assistance publique (servie sur /api/support) : sert d'« URL d'assistance » dans App Store Connect. */
export const supportPageHtml = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Assistance – Ikiashop</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;padding:24px;line-height:1.6;color:#000;background:#F6F0E5}h1{font-size:26px}h2{font-size:18px;margin-top:28px}a{color:#000}</style></head>
<body>
<h1>Assistance Ikiashop</h1>
<p>Une question sur une commande, un problème de compte ou un contenu à signaler ? Écrivez-nous à <a href="mailto:${CONTACT}">${CONTACT}</a>. Nous répondons en général sous 24 heures.</p>
<h2>Questions fréquentes</h2>
<p><strong>Comment suivre ma commande ?</strong> Dans l’application : Profil, onglet Commandes.</p>
<p><strong>Comment signaler un article ?</strong> Ouvrez la fiche de l’article et touchez « Signaler cet article ».</p>
<p><strong>Comment supprimer mon compte ?</strong> Profil, onglet Aide (client) ou Compte (vendeur), puis « Supprimer mon compte ».</p>
<p><strong>J’ai oublié mon mot de passe.</strong> Contactez la boutique chez qui vous avez commandé, ou écrivez-nous.</p>
<h2>Confidentialité</h2>
<p><a href="/api/privacy">Politique de confidentialité</a></p>
</body></html>`;
