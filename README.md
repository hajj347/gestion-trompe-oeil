# Gestion Trompe-l'œil — installation

## Ce que contient le projet
- Catalogue des 6 références et prix : Cacahuète 7 €, Noisette 7 €, Pécan 8 €, Pistache 8 €, Citron 6 €, Framboise 6 €.
- Stocks modifiables uniquement par +1 / −1.
- Commandes avec pseudo Snapchat, produit, quantité, livraison/retrait, notes et statut.
- Date de vente flash, total des ventes et historique.
- Présence en direct et couleurs Majid (bleu), Hafsa (rose), Kawthar (vert), Halima (violet).

## Étape 1 — Supabase
1. Crée un projet sur https://supabase.com/.
2. Ouvre **SQL Editor**, colle le contenu de `supabase-setup.sql`, puis exécute-le.
3. Dans **Project Settings → API**, copie le Project URL et la clé `anon` / publishable.
4. Dans `app.js`, remplace `REMPLACER_PAR_URL_SUPABASE` et `REMPLACER_PAR_CLE_ANON_SUPABASE`.
5. Modifie immédiatement les PIN d'exemple dans le SQL avant de mettre en ligne. Les exemples sont : 1357, 2468, 3579, 4680.

## IMPORTANT — sécurité
Cette livraison est un prototype fonctionnel, pas encore une version sécurisée pour de vraies données. Le SQL contient des politiques de démonstration permissives : quiconque connaissant l'URL du projet pourrait lire/modifier les données. Ne mets pas de vrais clients/commandes en ligne avant d'avoir remplacé ces politiques par une authentification Supabase individuelle et des règles RLS strictes. Les PIN d'exemple ne doivent jamais être conservés.

## Étape 2 — GitHub
1. Ouvre https://github.com/hajj347/gestion-trompe-oeil
2. Clique **Add file → Upload files**.
3. Dépose `index.html`, `style.css`, `app.js`, `supabase-setup.sql` et `README.md` (tu peux aussi déposer le dossier `assets` si besoin).
4. Clique **Commit changes**.

## Étape 3 — GitHub Pages
1. Dans le dépôt, ouvre **Settings → Pages**.
2. Dans **Build and deployment**, choisis **Deploy from a branch**.
3. Sélectionne `main` et `/ (root)`, puis **Save**.
4. Le site sera publié à : https://hajj347.github.io/gestion-trompe-oeil/

Les photos produits pourront être ajoutées ensuite. Le stock initial est volontairement à zéro : renseigne les quantités réelles avant les ventes.
