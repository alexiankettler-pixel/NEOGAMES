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

  manoir: dynamic(() => import("./games/Manoir"), { ssr: false, loading: () => <Loading /> }),
  citesim: dynamic(() => import("./games/CiteSim"), { ssr: false, loading: () => <Loading /> }),
  "nuit-noire": dynamic(() => import("./games/NuitNoire"), { ssr: false, loading: () => <Loading /> }),
  // "mon-jeu": dynamic(() => import("./games/MonJeu"), { ssr: false, loading: () => <Loading /> }),
};

export { Loading };
