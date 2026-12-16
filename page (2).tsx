import { SITE_NAME } from "@/lib/config";

export const metadata = { title: "Mentions légales et confidentialité" };

// ⚠️ À COMPLÉTER avant de lancer : remplace les [CROCHETS] par tes vraies informations.
export default function Legal() {
  return (
    <div className="panel prose">
      <h1>Mentions légales &amp; confidentialité</h1>

      <h2>Éditeur du site</h2>
      <p>
        {SITE_NAME} est édité par [NOM PRÉNOM ou RAISON SOCIALE], [ADRESSE], [SIRET si entreprise], contact : [EMAIL].
        Hébergeur : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Nous collectons ton email, ton pseudo et ta progression de jeu pour faire fonctionner ton compte. Les données sont
        stockées chez Supabase. Tu peux demander l'accès, la rectification ou la suppression de tes données à [EMAIL].
      </p>

      <h2>Cookies et publicité</h2>
      <p>
        Avec ton accord, des partenaires publicitaires (Google AdSense) déposent des cookies pour afficher des annonces.
        Tu peux refuser : le site fonctionne de la même façon. Ton choix est mémorisé sur ton appareil.
      </p>
    </div>
  );
}
