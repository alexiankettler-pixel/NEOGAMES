"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export type Profile = { username: string; xp: number; coins: number; premium: boolean };

type GuestData = {
  xp: number;
  coins: number;
  scores: Record<string, number>;
  saves: Record<string, unknown>;
  lastDaily?: number;
};

const GUEST_KEY = "neoarcade:guest";
const EMPTY_GUEST: GuestData = { xp: 0, coins: 0, scores: {}, saves: {} };

function readGuest(): GuestData {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    return raw ? { ...EMPTY_GUEST, ...JSON.parse(raw) } : { ...EMPTY_GUEST };
  } catch {
    return { ...EMPTY_GUEST };
  }
}

function writeGuest(g: GuestData) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(g));
  } catch {
    /* stockage plein ou bloqué : on ignore */
  }
}

type Ctx = {
  ready: boolean;
  user: User | null;
  profile: Profile;
  isGuest: boolean;
  cloud: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, username: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  award: (game: string, xp: number, coins: number, score: number) => Promise<{ xp: number; coins: number }>;
  spend: (amount: number) => Promise<boolean>;
  addCoinsLocal: (amount: number) => Promise<void>;
  saveGame: (slug: string, data: unknown) => Promise<void>;
  loadGame: <T,>(slug: string) => Promise<T | null>;
  claimDaily: () => Promise<number>;
  getToken: () => Promise<string | null>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<Profile | null>(null);
  const [guest, setGuest] = useState<GuestData>(EMPTY_GUEST);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!supabase || !u) {
      setCloudProfile(null);
      return;
    }
    const { data } = await supabase.from("profiles").select("username,xp,coins,premium").eq("id", u.id).maybeSingle();
    if (data) setCloudProfile(data as Profile);
  }, []);

  useEffect(() => {
    setGuest(readGuest());
    if (!supabase) {
      setReady(true);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const u = data.session?.user ?? null;
      setUser(u);
      await loadProfile(u);
      if (active) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      const u = session?.user ?? null;
      setUser(u);
      void loadProfile(u);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const isGuest = !user;
  const profile: Profile = useMemo(() => {
    if (user && cloudProfile) return cloudProfile;
    return { username: "Invité", xp: guest.xp, coins: guest.coins, premium: false };
  }, [user, cloudProfile, guest]);

  const updateGuest = useCallback((fn: (g: GuestData) => GuestData) => {
    setGuest((prev) => {
      const next = fn(prev);
      writeGuest(next);
      return next;
    });
  }, []);

  const signIn: Ctx["signIn"] = async (email, password) => {
    if (!supabase) return "Les comptes ne sont pas encore configurés sur ce site.";
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? "Email ou mot de passe incorrect." : null;
  };

  const signUp: Ctx["signUp"] = async (email, password, username) => {
    if (!supabase) return "Les comptes ne sont pas encore configurés sur ce site.";
    const { error } = await supabase.auth.signUp({ email, password, options: { data: { username } } });
    return error ? error.message : null;
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setUser(null);
    setCloudProfile(null);
  };

  const award: Ctx["award"] = async (game, xp, coins, score) => {
    const boosted = Math.round(xp * (profile.premium ? 1.5 : 1));
    if (supabase && user) {
      const { data } = await supabase.rpc("award_progress", {
        p_game: game,
        p_xp: boosted,
        p_coins: coins,
        p_score: Math.round(score),
      });
      if (data) setCloudProfile(data as Profile);
      return { xp: boosted, coins };
    }
    updateGuest((g) => ({
      ...g,
      xp: g.xp + boosted,
      coins: g.coins + coins,
      scores: { ...g.scores, [game]: Math.max(g.scores[game] ?? 0, Math.round(score)) },
    }));
    return { xp: boosted, coins };
  };

  const spend: Ctx["spend"] = async (amount) => {
    if (profile.coins < amount) return false;
    if (supabase && user) {
      const { data } = await supabase.rpc("spend_coins", { p_amount: amount });
      if (!data) return false;
      await loadProfile(user);
      return true;
    }
    updateGuest((g) => ({ ...g, coins: g.coins - amount }));
    return true;
  };

  // Utilisé uniquement pour les invités (pubs récompensées). Pour un compte, voir RewardedAd.
  const addCoinsLocal: Ctx["addCoinsLocal"] = async (amount) => {
    if (supabase && user) {
      await supabase.rpc("award_progress", { p_game: "bonus", p_xp: 0, p_coins: amount, p_score: 0 });
      await loadProfile(user);
    } else {
      updateGuest((g) => ({ ...g, coins: g.coins + amount }));
    }
  };

  const saveGame: Ctx["saveGame"] = async (slug, data) => {
    if (supabase && user) {
      await supabase.rpc("save_game", { p_game: slug, p_data: data });
    } else {
      updateGuest((g) => ({ ...g, saves: { ...g.saves, [slug]: data } }));
    }
  };

  const loadGame: Ctx["loadGame"] = async <T,>(slug: string) => {
    if (supabase && user) {
      const { data } = await supabase.from("game_progress").select("data").eq("user_id", user.id).eq("game", slug).maybeSingle();
      const d = data?.data as T | undefined;
      return d && Object.keys(d as object).length > 0 ? d : null;
    }
    return (readGuest().saves[slug] as T | undefined) ?? null;
  };

  const claimDaily: Ctx["claimDaily"] = async () => {
    if (supabase && user) {
      const { data } = await supabase.rpc("claim_daily");
      await loadProfile(user);
      return (data as number) ?? 0;
    }
    const g = readGuest();
    if (g.lastDaily && Date.now() - g.lastDaily < 20 * 3600 * 1000) return 0;
    updateGuest((x) => ({ ...x, coins: x.coins + 20, lastDaily: Date.now() }));
    return 20;
  };

  const getToken = async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  const refresh = async () => {
    await loadProfile(user);
  };

  const value: Ctx = {
    ready,
    user,
    profile,
    isGuest,
    cloud: supabaseConfigured,
    signIn,
    signUp,
    signOut,
    award,
    spend,
    addCoinsLocal,
    saveGame,
    loadGame,
    claimDaily,
    getToken,
    refresh,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
