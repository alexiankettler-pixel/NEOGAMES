"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { levelProgress } from "@/lib/levels";
import { GAMES } from "@/lib/games";
import { RewardedAd } from "@/components/RewardedAd";

export default function ProfilePage() {
  const { profile, isGuest, signOut, ready } = useAuth();
  const lp = levelProgress(profile.xp);

  if (!ready) return null;

  return (
    <div className="panel">
      <h1>{profile.username}</h1>
      {isGuest && (
        <p className="warn">
          Tu joues en invité : ta progression reste sur cet appareil. <Link href="/auth">Crée un compte</Link> pour la sauvegarder en ligne.
        </p>
      )}
      <div className="stats">
        <div className="stat"><b>Niveau {lp.level}</b><span>{profile.xp} XP au total</span></div>
        <div className="stat"><b>🪙 {profile.coins}</b><span>pièces</span></div>
      </div>
      <div className="xpbar big"><span style={{ width: `${Math.round(lp.ratio * 100)}%` }} /></div>
      <p className="muted">{lp.current} / {lp.needed} XP pour le niveau {lp.level + 1}</p>

      {GAMES.length > 0 && (
        <>
          <h2>Reprendre une partie</h2>
          <div className="row wrap">
            {GAMES.map((g) => (
              <Link key={g.slug} href={`/play/${g.slug}`} className="btn ghost">{g.emoji} {g.title}</Link>
            ))}
          </div>
        </>
      )}

      <h2>Gagner des pièces</h2>
      <div className="row wrap">
        <RewardedAd />
      </div>

      {!isGuest && (
        <p style={{ marginTop: 32 }}>
          <button className="btn ghost" onClick={() => signOut()}>Se déconnecter</button>
        </p>
      )}
    </div>
  );
}
