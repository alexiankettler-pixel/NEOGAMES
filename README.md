# NeoArcade — le site (sans jeux, sans paiement)

Site Next.js prêt à recevoir tes jeux. Il fournit déjà :

- **Comptes** (email + mot de passe) via Supabase, ou **mode invité** (progression dans le navigateur)
- **Progression** : XP, niveaux, pièces, bonus quotidien, sauvegarde de partie dans le cloud, classement par jeu
- **Publicité** : bannières Google AdSense (avec bandeau de consentement) + bouton « pub récompensée » (simulation, voir plus bas)
- Pages : accueil (catalogue), jeu, profil, connexion, mentions légales

Il ne contient **aucun jeu** et **aucun système de paiement**.

## Tester chez toi
```bash
npm install
npm run dev      # http://localhost:3000
```

## Mettre en ligne
1. **Supabase** (comptes) : crée un projet sur supabase.com → SQL Editor → colle `supabase/schema.sql` → Run.
   Puis *Project Settings → API* : copie l'URL et les clés.
2. **GitHub** : mets ce dossier dans un dépôt.
3. **Vercel** : *Add New Project* → ton dépôt → ajoute les variables de `.env.example` → Deploy.
4. Dans Supabase → *Authentication → URL Configuration*, mets l'adresse de ton site dans *Site URL*.
5. **AdSense** (plus tard) : inscris ton site sur adsense.google.com, puis renseigne `NEXT_PUBLIC_ADSENSE_CLIENT` et `NEXT_PUBLIC_ADSENSE_SLOT`.
   En Europe, active aussi le bandeau de consentement certifié Google (AdSense → Confidentialité et messages).

## Ajouter un jeu (3 étapes)
1. Mets ton composant dans `src/components/games/MonJeu.tsx` (`export default function MonJeu() {…}`).
   Il remplit tout le cadre du jeu. Pour la progression il utilise le hook du site :
   ```tsx
   import { useAuth } from "../AuthProvider";
   const { award, spend, saveGame, loadGame, profile } = useAuth();
   await award("mon-jeu", xp, pieces, score);   // fin de partie : XP, pièces, meilleur score (classement)
   const ok = await spend(25);                  // dépenser des pièces (true si assez)
   await saveGame("mon-jeu", etat);             // sauvegarde (cloud si connecté, sinon navigateur)
   const etat = await loadGame("mon-jeu");      // reprise de partie
   ```
2. Déclare-le dans `src/lib/games.ts` (titre, emoji, description…).
3. Branche-le dans `src/components/GameRegistry.tsx` avec la même clé (`slug`).

Si ton jeu utilise three.js : `npm install three @types/three`.
Les 3 jeux fournis à part (`neoarcade-games`) suivent exactement ce modèle.

## À faire avant de lancer
- [ ] Remplir `src/app/legal/page.tsx` (ton nom ou société, adresse, email, SIRET si tu en as un).
- [ ] Changer le nom du site dans `src/lib/config.ts`.
- [ ] Statut pour encaisser tes revenus publicitaires et déclaration : voir un comptable ou l'URSSAF (je ne peux pas te conseiller sur la fiscalité).

## Pub récompensée
`src/components/RewardedAd.tsx` est une **simulation** (compte à rebours 15 s, +10 pièces). Elle ne rapporte rien : remplace-la par le SDK d'un
réseau de pubs récompensées pour le web, ou retire les `<RewardedAd />`.

## Paiements plus tard ?
Le profil contient déjà un champ `premium` (masque les pubs, +50 % d'XP). Rien ne le modifie pour l'instant : tu pourras brancher le système de paiement
de ton choix, qui devra appeler une fonction SQL réservée au serveur (jamais le navigateur).

## Sécurité
XP et pièces ne se modifient que par des fonctions SQL contrôlées (plafond par partie et par heure). Limite connue : le score envoyé au classement est calculé
dans le navigateur, un joueur motivé peut le falsifier.
