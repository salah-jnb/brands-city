import { createClient } from "@supabase/supabase-js";

// L'URL du projet et la clé "publishable" sont publiques par conception : la sécurité
// repose sur la RLS. Ne JAMAIS mettre la clé service_role dans le frontend.
const DEFAULT_URL = "https://gwzwtutemavnuekrldea.supabase.co";
const DEFAULT_KEY = "sb_publishable_wNdWAjVxXQ8BEjecvoqBmQ_xrLWqOVj";

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_URL;
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || DEFAULT_KEY;

export const STORAGE_BUCKET = "shoes";
export const STORAGE_PUBLIC_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/`;

const isBrowser = typeof window !== "undefined";

// Côté serveur (SSR) : aucune session persistée, lecture publique uniquement.
export const supabase = createClient(SUPABASE_URL, KEY, {
  auth: { persistSession: isBrowser, autoRefreshToken: isBrowser, detectSessionInUrl: false },
});

// URL complète d'une image : les anciens chemins relatifs ("/images/x.png") sont dans le bucket.
export const imageUrl = (u?: string | null) => {
  if (!u) return "";
  if (/^https?:\/\//.test(u)) return u;
  return `${STORAGE_PUBLIC_PREFIX}${u.replace(/^\/+/, "")}`;
};

export const storagePathFromUrl = (u?: string | null): string | null => {
  if (!u) return null;
  if (u.startsWith(STORAGE_PUBLIC_PREFIX)) return u.slice(STORAGE_PUBLIC_PREFIX.length);
  if (!/^https?:\/\//.test(u)) return u.replace(/^\/+/, "");
  return null;
};
