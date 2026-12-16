"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";

const REWARD = 10;
const DURATION = 15;
const COOLDOWN_MS = 60_000;

// ⚠️ PLACEHOLDER : ce composant simule une pub récompensée (compte à rebours de 15 s).
// Pour gagner de l'argent, remplace la zone "ad-box" par le SDK d'un réseau de pubs récompensées
// pour le web (ex. Google Ad Manager "rewarded ads", AdinPlay, Adsterra...) et appelle `grant()`
// uniquement dans le callback "récompense accordée" du réseau.
export function RewardedAd() {
  const { addCoinsLocal, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(DURATION);
  const [done, setDone] = useState(false);
  const [cool, setCool] = useState(0);

  useEffect(() => {
    if (!open || done) return;
    if (left <= 0) {
      setDone(true);
      return;
    }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [open, left, done]);

  useEffect(() => {
    const last = Number(localStorage.getItem("neoarcade:last-reward") ?? 0);
    const tick = () => setCool(Math.max(0, Math.ceil((last + COOLDOWN_MS - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [open]);

  if (profile.premium) return null;

  const grant = async () => {
    localStorage.setItem("neoarcade:last-reward", String(Date.now()));
    await addCoinsLocal(REWARD);
    setOpen(false);
    setDone(false);
    setLeft(DURATION);
  };

  return (
    <>
      <button className="btn gold" disabled={cool > 0} onClick={() => setOpen(true)}>
        {cool > 0 ? `Prochaine pub dans ${cool}s` : `▶ Regarder une pub : +${REWARD} 🪙`}
      </button>
      {open && (
        <div className="modal" role="dialog">
          <div className="modal-card">
            <h3>Publicité</h3>
            <div className="ad-box">Ici s'affiche la vidéo du réseau publicitaire.</div>
            {!done ? (
              <p>Récompense dans {left}s…</p>
            ) : (
              <button className="btn gold" onClick={grant}>Récupérer +{REWARD} 🪙</button>
            )}
            {!done && (
              <button className="btn ghost" onClick={() => { setOpen(false); setLeft(DURATION); }}>
                Annuler
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
