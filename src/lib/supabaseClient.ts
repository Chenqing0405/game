import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const forceDemo = import.meta.env.VITE_USE_DEMO === "true";

export function isSupabaseConfigured(): boolean {
  return Boolean(url && key) && !forceDemo;
}

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true } }) : null;
