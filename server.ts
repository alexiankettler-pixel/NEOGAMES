import { createClient } from "@supabase/supabase-js";

// Client serveur avec la clé "service role" : à n'utiliser QUE dans les routes API.
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function userFromRequest(req: Request) {
  const admin = supabaseAdmin();
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!admin || !token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

// Anti-abus très simple (mémoire du serveur) : max N requêtes par fenêtre et par clé.
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  return true;
}
