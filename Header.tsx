"use client";

import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { levelProgress } from "@/lib/levels";
import { SITE_NAME } from "@/lib/config";

export function Header() {
  const { profile, isGuest, ready } = useAuth();
  const lp = levelProgress(profile.xp);

  return (
    <header className="header">
      <Link href="/" className="logo">
        <span className="logo-dot" /> {SITE_NAME}
      </Link>
      <div className="hud">
        {ready && (
          <>
            <Link href="/profile" className="pill" title="Ton profil">
              <span className="lvl">Niv. {lp.level}</span>
              <span className="xpbar"><span style={{ width: `${Math.round(lp.ratio * 100)}%` }} /></span>
            </Link>
            <span className="pill gold">🪙 {profile.coins}</span>
            {isGuest ? (
              <Link href="/auth" className="btn small">Se connecter</Link>
            ) : (
              <Link href="/profile" className="pill">{profile.username}</Link>
            )}
          </>
        )}
      </div>
    </header>
  );
}
