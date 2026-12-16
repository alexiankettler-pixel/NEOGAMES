"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";

export default function AuthPage() {
  const { signIn, signUp, cloud } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    const err = mode === "login" ? await signIn(email, password) : await signUp(email, password, username);
    setBusy(false);
    if (err) return setError(err);
    if (mode === "signup") {
      setInfo("Compte créé ! Si on te demande de confirmer ton email, clique sur le lien reçu puis connecte-toi.");
      setMode("login");
    } else {
      router.push("/");
    }
  };

  return (
    <div className="panel narrow">
      <h1>{mode === "login" ? "Connexion" : "Créer un compte"}</h1>
      <p className="muted">Un compte te permet de retrouver ta progression, tes pièces et ta ville sur tous tes appareils.</p>
      {!cloud && (
        <p className="warn">Les comptes seront actifs dès que Supabase sera configuré (voir le README). En attendant tu joues en mode invité.</p>
      )}
      <form onSubmit={submit} className="form">
        {mode === "signup" && (
          <label>
            Pseudo
            <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={20} required placeholder="TonPseudo" />
          </label>
        )}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>
        {error && <p className="error">{error}</p>}
        {info && <p className="ok">{info}</p>}
        <button className="btn" disabled={busy}>{busy ? "…" : mode === "login" ? "Se connecter" : "S'inscrire"}</button>
      </form>
      <p className="muted">
        {mode === "login" ? "Pas encore de compte ?" : "Déjà inscrit ?"}{" "}
        <button className="link" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
          {mode === "login" ? "Créer un compte" : "Se connecter"}
        </button>
      </p>
      <p className="muted"><Link href="/">← Continuer en invité</Link></p>
    </div>
  );
}
