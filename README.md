# NeoArcade — projet complet (site + 3 jeux)

Contient le site (comptes, XP, pièces, classement, pubs) et les jeux : 🕯️ Le Manoir Hanté (horreur 3D), 🏙️ Cité 3D (simulation 3D), 👁️ Nuit Noire (horreur IA).
Pas de système de paiement.

## Mise en ligne
1. **Supabase** : crée un projet, SQL Editor → colle `supabase/schema.sql` → Run. Project Settings → API : note l'URL et les clés.
2. **GitHub** : crée un dépôt et mets-y TOUT le contenu de ce dossier (la liste exacte des fichiers attendus est dans `FILES.txt`).
3. **Vercel** : Add New → Project → ton dépôt → Environment Variables :
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` → Deploy.
4. Supabase → Authentication → URL Configuration : mets l'adresse Vercel dans « Site URL ». Ajoute `NEXT_PUBLIC_SITE_URL` dans Vercel puis Redeploy.
5. (Facultatif) `ANTHROPIC_API_KEY` dans Vercel pour que Nuit Noire utilise vraiment l'IA.

## Avant la pub
- Remplir `src/app/legal/page.tsx` (tes informations à la place des [CROCHETS]).
- Jouer à chaque jeu pour vérifier.
- AdSense : `NEXT_PUBLIC_ADSENSE_CLIENT` et `NEXT_PUBLIC_ADSENSE_SLOT` quand le site est approuvé.
- La pub « récompensée » (`RewardedAd.tsx`) est une simulation qui ne rapporte rien : branche un vrai réseau ou retire-la.

## Modifier
- Nom du site : `src/lib/config.ts` · Couleurs : `src/app/globals.css`
- Ajouter un jeu : composant dans `src/components/games/`, puis `src/lib/games.ts` et `src/components/GameRegistry.tsx`.
- Les jeux enregistrent la progression avec `useAuth()` : `award`, `spend`, `saveGame`, `loadGame`.

## Test en local
```bash
npm install
npm run dev
```
