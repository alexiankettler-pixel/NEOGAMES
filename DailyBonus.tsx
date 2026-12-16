"use client";

import { useState } from "react";
import { useAuth } from "./AuthProvider";

export function DailyBonus() {
  const { claimDaily, ready } = useAuth();
  const [msg, setMsg] = useState("");

  if (!ready) return null;

  return (
    <div className="daily">
      <button
        className="btn gold"
        onClick={async () => {
          const n = await claimDaily();
          setMsg(n > 0 ? `+${n} 🪙 récupérées, reviens demain !` : "Déjà récupéré. Reviens un peu plus tard !");
        }}
      >
        🎁 Bonus quotidien
      </button>
      {msg && <span className="muted">{msg}</span>}
    </div>
  );
}
