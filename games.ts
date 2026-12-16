export type GameInfo = {
  slug: string; // identifiant dans l'URL : /play/<slug>
  title: string;
  genre: string;
  emoji: string;
  tagline: string;
  description: string;
  controls: string;
  gradient: string; // fond de la carte sur l'accueil
};

// ➜ Ajoute tes jeux ici (voir README.md, section "Ajouter un jeu").
export const GAMES: GameInfo[] = [

  {
    slug: "manoir",
    title: "Le Manoir Hanté",
    genre: "Horreur",
    emoji: "🕯️",
    tagline: "Trouve les 5 clés avant que IL te trouve.",
    description:
      "Un labyrinthe 3D généré à chaque partie, une lampe qui faiblit et une créature qui flaire ta trace. Récupère les clés, ouvre la porte, survis.",
    controls: "PC : ZQSD / WASD + souris · Mobile : glisse à gauche pour avancer, à droite pour regarder",
    gradient: "linear-gradient(135deg,#3a0a14,#14051f)",
  },
  {
    slug: "citesim",
    title: "Cité 3D",
    genre: "Simulation",
    emoji: "🏙️",
    tagline: "Construis ta ville, gère ton économie.",
    description:
      "Pose maisons, boutiques, usines et parcs sur une carte 3D. Optimise les bonus de voisinage, remplis des objectifs et fais grandir ta cité. Ta ville est sauvegardée.",
    controls: "Clic / toucher : construire · Glisser : tourner la caméra · Molette / pincer : zoom",
    gradient: "linear-gradient(135deg,#06303f,#0b1b3a)",
  },
  {
    slug: "nuit-noire",
    title: "Nuit Noire — horreur IA",
    genre: "Horreur IA",
    emoji: "👁️",
    tagline: "Une histoire d'horreur qui s'écrit selon tes choix.",
    description:
      "Une IA invente ton cauchemar en direct. Chaque choix change l'histoire. Garde ton sang-froid : ta santé mentale est ta vraie barre de vie.",
    controls: "Choisis une option ou écris librement ce que tu fais",
    gradient: "linear-gradient(135deg,#1c0b2e,#2b0a0a)",
  },


  // {
  //   slug: "mon-jeu",
  //   title: "Mon jeu",
  //   genre: "Action",
  //   emoji: "🎮",
  //   tagline: "Une phrase d'accroche.",
  //   description: "Description plus longue pour le référencement.",
  //   controls: "Flèches pour bouger, espace pour sauter",
  //   gradient: "linear-gradient(135deg,#3a0a14,#14051f)",
  // },
];

export function getGame(slug: string) {
  return GAMES.find((g) => g.slug === slug);
}
