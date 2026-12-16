import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && anon);

// Sans variables d'environnement, le site fonctionne en "mode invité" (progression locale).
export const supabase: SupabaseClient | null = supabaseConfigured ? createClient(url!, anon!) : null;
