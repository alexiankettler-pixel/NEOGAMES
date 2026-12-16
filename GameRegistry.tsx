"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

function Loading() {
  return <div className="game-loading">Chargement du jeu…</div>;
}

// ➜ Associe chaque "slug" de src/lib/games.ts à son composant React.
// Exemple :
//   "mon-jeu": dynamic(() => import("./games/MonJeu"), { ssr: false, loading: () => <Loading /> }),
export const GAME_COMPONENTS: Record<string, ComponentType> = {
  // "mon-jeu": dynamic(() => import("./games/MonJeu"), { ssr: false, loading: () => <Loading /> }),
};

export { Loading };
