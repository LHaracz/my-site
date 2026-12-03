import { createClient } from "@supabase/supabase-js";
import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

export interface CapstoneLatest {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
  updated_at: string;
}

function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function saveLatest(probe: CapstoneProbe, answer: CapstoneAnswer): Promise<void> {
  const client = supabase();
  if (!client) {
    throw new Error("Supabase env vars not set. See .env.example and the README.");
  }
  const { error } = await client.from("capstone_latest").upsert({
    key: "latest",
    probe,
    answer,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`Could not save the latest decision: ${error.message}`);
  }
}

export async function loadLatest(): Promise<CapstoneLatest | null> {
  const client = supabase();
  if (!client) return null;
  const { data, error } = await client
    .from("capstone_latest")
    .select("probe, answer, updated_at")
    .eq("key", "latest")
    .maybeSingle();
  if (error || !data) return null;
  return data as CapstoneLatest;
}