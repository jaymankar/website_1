import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;

export function isSupabaseClientConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return Boolean(url?.trim() && anonKey?.trim());
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseClientConfigured()) return null;
  if (browserClient) return browserClient;

  browserClient = createClient(
    (import.meta.env.VITE_SUPABASE_URL as string).trim(),
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string).trim(),
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    }
  );

  return browserClient;
}

