"use client";

import { useEffect, useState } from "react";
import { getGame } from "@/lib/games";
import { supabase } from "@/lib/supabase";
import { AdSlot } from "./AdSlot";
import { RewardedAd } from "./RewardedAd";
import { GAME_COMPONENTS } from "./GameRegistry";

type Row = { username: string; best_score: number };

export function GameShell({ slug }: { slug: string }) {
  const game = getGame(slug)!;
  const Game = GAME_COMPONENTS[slug];
  const [board, setBoard] = useState<Row[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase.rpc("leaderboard", { p_game: slug }).then(({ data }) => setBoard((data as Row[]) ?? []));
  }, [slug]);

  return (
    <div className="play">
      <div className="play-main">
        <h1>{game.emoji} {game.title}</h1>
        <div className="game-frame">
          {Game ? <Game /> : <div className="game-loading">Ce jeu n'est pas encore branché (voir GameRegistry.tsx).</div>}
        </div>
        <p className="muted small">{game.controls}</p>
        <AdSlot />
      </div>
      <aside className="play-side">
        <div className="panel">
          <h3>🏆 Classement</h3>
          {board.length === 0 ? (
            <p className="muted small">Sois le premier au classement ! (compte requis)</p>
          ) : (
            <ol className="board">
              {board.map((r, i) => (
                <li key={i}><span>{r.username}</span><b>{r.best_score}</b></li>
              ))}
            </ol>
          )}
        </div>
        <div className="panel">
          <h3>Besoin de pièces ?</h3>
          <RewardedAd />
        </div>
      </aside>
    </div>
  );
}
