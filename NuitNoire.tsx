"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "../AuthProvider";

type Scene = { story: string; choices: string[]; sanityDelta: number; safeChoice: number; ended: boolean; demo?: boolean };
type Turn = { role: "user" | "assistant"; content: string };
type LogItem = { kind: "story" | "you" | "sys"; text: string };

const HINT_COST = 15;
const MAX_TURNS = 10;

export default function NuitNoire() {
  const { award, spend, profile } = useAuth();
  const [started, setStarted] = useState(false);
  const [log, setLog] = useState<LogItem[]>([]);
  const [scene, setScene] = useState<Scene | null>(null);
  const [sanity, setSanity] = useState(100);
  const [turn, setTurn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [free, setFree] = useState("");
  const [hint, setHint] = useState("");
  const [end, setEnd] = useState<{ win: boolean; xp: number; coins: number; score: number } | null>(null);
  const history = useRef<Turn[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const lastAction = useRef("");

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [log, busy]);

  const finish = async (win: boolean, turns: number, finalSanity: number) => {
    const xp = turns * 6 + (win ? 60 : 0);
    const coins = win ? 12 : 2;
    const score = turns * 10 + (win ? finalSanity + 100 : 0);
    setEnd({ win, xp, coins, score });
    await award("nuit-noire", xp, coins, score);
  };

  const ask = async (action: string, nextTurn: number, currentSanity: number) => {
    setBusy(true);
    setError("");
    setHint("");
    lastAction.current = action;
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ history: history.current, action, turn: nextTurn, sanity: currentSanity }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erreur");
      const s = data as Scene;

      history.current.push(
        { role: "user", content: nextTurn === 0 ? "Commence l'histoire." : `Action du joueur : ${action}` },
        { role: "assistant", content: JSON.stringify({ story: s.story, choices: s.choices, sanityDelta: s.sanityDelta, safeChoice: s.safeChoice, ended: s.ended }) }
      );

      const newSanity = Math.max(0, Math.min(100, currentSanity + s.sanityDelta));
      setSanity(newSanity);
      setTurn(nextTurn);
      setScene(s);
      setLog((l) => [...l, { kind: "story", text: s.story }]);

      if (newSanity <= 0) {
        setLog((l) => [...l, { kind: "sys", text: "Ton esprit se brise. Les ombres t'emportent…" }]);
        await finish(false, nextTurn, 0);
      } else if (s.ended || nextTurn >= MAX_TURNS) {
        await finish(true, nextTurn, newSanity);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur réseau");
    }
    setBusy(false);
  };

  const begin = () => {
    history.current = [];
    setStarted(true);
    setLog([]);
    setEnd(null);
    setSanity(100);
    setTurn(0);
    setScene(null);
    void ask("", 0, 100);
  };

  const choose = (text: string) => {
    if (busy || !scene || end) return;
    setLog((l) => [...l, { kind: "you", text: `➤ ${text}` }]);
    setFree("");
    void ask(text, turn + 1, sanity);
  };

  const useHint = async () => {
    if (!scene || scene.choices.length === 0) return;
    const ok = await spend(HINT_COST);
    if (!ok) return setError(`Il te faut ${HINT_COST} 🪙 pour un indice.`);
    setHint(`💡 Ton instinct te souffle : « ${scene.choices[scene.safeChoice] ?? scene.choices[0]} »`);
  };

  if (!started) {
    return (
      <div className="overlay">
        <h2>👁️ Nuit Noire</h2>
        <p>
          Une IA écrit ton cauchemar en direct. Chaque choix change l'histoire. Ta santé mentale baisse quand tu prends de mauvaises décisions :
          à zéro, c'est fini. Survis {MAX_TURNS} scènes pour t'échapper à l'aube.
        </p>
        <p className="muted small">Jeu d'horreur textuel généré par IA. Déconseillé aux moins de 13 ans.</p>
        <button className="btn" onClick={begin}>Commencer la nuit</button>
      </div>
    );
  }

  return (
    <div className="story">
      <div className="hudbar" style={{ position: "static", padding: "8px 12px" }}>
        <span className="chip">Scène {Math.min(turn + 1, MAX_TURNS)}/{MAX_TURNS}</span>
        <span className="chip" style={{ flex: 1 }}>
          🧠 Santé mentale
          <div className="sanity"><span style={{ width: `${sanity}%` }} /></div>
        </span>
      </div>
      <div className="story-log" ref={logRef}>
        {log.map((l, i) => (
          <p key={i} className={l.kind === "you" ? "you" : l.kind === "sys" ? "error" : ""}>{l.text}</p>
        ))}
        {busy && <p className="muted">Quelque chose s'approche…</p>}
        {error && (
          <p className="error">
            {error}{" "}
            <button className="link" onClick={() => ask(lastAction.current, turn === 0 && !scene ? 0 : turn + 1, sanity)}>
              Réessayer
            </button>
          </p>
        )}
        {hint && <p style={{ color: "var(--gold)" }}>{hint}</p>}
        {scene?.demo && <p className="muted small">(Mode démo : ajoute ta clé ANTHROPIC_API_KEY pour une histoire infinie.)</p>}
      </div>

      {end ? (
        <div className="story-ctrl">
          <b>{end.win ? "🌅 Tu as survécu à la nuit !" : "💀 Tu n'as pas survécu…"}</b>
          <span>+{end.xp} XP · +{end.coins} 🪙 · Score {end.score}</span>
          <button className="btn" onClick={begin}>Rejouer une nouvelle nuit</button>
        </div>
      ) : (
        scene && (
          <div className="story-ctrl">
            <div className="choices">
              {scene.choices.map((c, i) => (
                <button key={i} className="btn ghost" disabled={busy} onClick={() => choose(c)}>
                  {i + 1}. {c}
                </button>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                if (free.trim()) choose(free.trim());
              }}
            >
              <input value={free} onChange={(e) => setFree(e.target.value)} maxLength={120} placeholder="Ou écris ce que tu fais…" disabled={busy} />
              <button className="btn small" disabled={busy || !free.trim()}>OK</button>
              <button type="button" className="btn small gold" disabled={busy || profile.coins < HINT_COST} onClick={useHint} title="Indice">
                💡 {HINT_COST} 🪙
              </button>
            </form>
          </div>
        )
      )}
    </div>
  );
}
