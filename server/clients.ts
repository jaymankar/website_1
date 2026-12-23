import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';

let cachedSupabaseAdmin: SupabaseClient | null = null;
let cachedGemini: GoogleGenAI | null = null;

export function isSupabaseServerConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export type SupabaseKeyRole =
  | 'service_role'
  | 'secret'
  | 'anon'
  | 'publishable'
  | 'unknown'
  | 'missing';

/**
 * Inspects SUPABASE_SERVICE_ROLE_KEY format/JWT role claim strictly in memory
 * to diagnose permission errors without ever exposing or logging the key.
 */
export function describeSupabaseKeyRole(): SupabaseKeyRole {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  if (!key) return 'missing';
  if (key.startsWith('sb_secret_')) return 'secret';
  if (key.startsWith('sb_publishable_')) return 'publishable';
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8')
      ) as { role?: unknown };
      if (payload.role === 'service_role') return 'service_role';
      if (payload.role === 'anon') return 'anon';
    } catch {
      return 'unknown';
    }
  }
  return 'unknown';
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseServerConfigured()) return null;
  if (cachedSupabaseAdmin) return cachedSupabaseAdmin;

  cachedSupabaseAdmin = createClient(
    process.env.SUPABASE_URL!.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
  return cachedSupabaseAdmin;
}

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  if (cachedGemini) return cachedGemini;

  cachedGemini = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedGemini;
}

/**
 * Publishes a Realtime Broadcast event over HTTPS via Supabase Realtime REST
 * without holding an open WebSocket per request or leaking channel objects.
 * Uses direct /realtime/v1/api/broadcast when possible for lowest latency.
 */
export async function broadcastToChannel(
  topic: string,
  event: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return false;

  try {
    const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [{ topic, event, payload }],
      }),
    });
    if (res.ok) return true;
  } catch {
    // Fall through to SDK httpSend if direct REST endpoint rejects
  }

  const admin = getSupabaseAdmin();
  if (!admin) return false;
  let channel: ReturnType<typeof admin.channel> | null = null;
  try {
    channel = admin.channel(topic);
    const result = await channel.httpSend(event, payload);
    return result.success !== false;
  } catch {
    return false;
  } finally {
    if (channel) {
      void admin.removeChannel(channel).catch(() => {});
    }
  }
}

/**
 * Publishes multiple Realtime Broadcast messages in a single HTTPS request
 * (e.g. creator + multiple active guest sessions simultaneously).
 */
export async function broadcastBatch(
  messages: Array<{ topic: string; event: string; payload: Record<string, unknown> }>
): Promise<boolean> {
  if (messages.length === 0) return true;
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return false;

  try {
    const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messages }),
    });
    if (res.ok) return true;
  } catch {
    // Fall back to parallel individual sends
  }

  const results = await Promise.all(
    messages.map((m) => broadcastToChannel(m.topic, m.event, m.payload))
  );
  return results.some(Boolean);
}

