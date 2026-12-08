import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config/env.js";

let supabaseClient: SupabaseClient | null = null;
let lastStatus = {
  configured: false,
  connected: false,
  url: "",
  error: "SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY not configured",
};

export function getSupabaseClient(): SupabaseClient | null {
  if (supabaseClient) return supabaseClient;
  const url = config.supabase.url;
  const key = config.supabase.publishableKey;
  if (!url || !key) {
    lastStatus = {
      configured: false,
      connected: false,
      url: "",
      error: "SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY not configured",
    };
    return null;
  }
  supabaseClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseClient;
}

export async function connectSupabase() {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { error } = await client.from("questions").select("id", { head: true, count: "exact" });
    if (error) {
      lastStatus = {
        configured: true,
        connected: true,
        url: config.supabase.url,
        error: error.message,
      };
    } else {
      lastStatus = {
        configured: true,
        connected: true,
        url: config.supabase.url,
        error: "",
      };
    }
    return client;
  } catch (e: any) {
    lastStatus = {
      configured: true,
      connected: false,
      url: config.supabase.url,
      error: e?.message || "Connection error",
    };
    return null;
  }
}

export function getSupabaseStatus() {
  return {
    ...lastStatus,
    url: config.supabase.url,
    configured: Boolean(config.supabase.url && config.supabase.publishableKey),
  };
}
