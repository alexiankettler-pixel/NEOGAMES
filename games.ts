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
