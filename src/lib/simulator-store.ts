import { createClient } from "@supabase/supabase-js";

/**
 * The simulator service's memory (Challenge 3).
 * One row (id = 1) holds the latest game, the answer, and every candidate's
 * results. /api/simulator/decide writes it; the /simulator page reads it.
 * Uses the same NEXT_PUBLIC_SUPABASE_* env vars as the guestbook.
 */

export interface CandidateResult {
  fraction: number;
  median: number;
  mean: number;
  probLoss: number;
}

export interface SimAnswer {
  recommendedFraction: number;
  medianFinalBalance: number;
  probLoss: number;
  reasoning: string;
}

export interface SimLatest {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  game: Record<string, any>;
  answer: SimAnswer;
  candidates: CandidateResult[];
}

// Same client helper as reasoning-store.ts
function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function saveLatest(row: SimLatest): Promise<void> {
  const client = supabase();
  if (!client) {
    throw new Error("Supabase env vars not set. See .env.example and the README.");
  }
  const { error } = await client
    .from("simulator_latest")
    .upsert({ id: 1, ...row, updated_at: new Date().toISOString() });
  if (error) {
    throw new Error(`Could not save the latest simulator answer: ${error.message}`);
  }
}

/** Returns null if nothing has been saved yet (page should show "no game yet"). */
export async function loadLatest(): Promise<SimLatest | null> {
  const client = supabase();
  if (!client) return null;
  const { data, error } = await client
    .from("simulator_latest")
    .select("game, answer, candidates")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data || !data.answer) return null;
  return data as SimLatest;
}