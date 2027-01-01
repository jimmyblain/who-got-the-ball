"use client";

import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type TeamWithPartners = Tables<"teams"> & { partners: Tables<"partners">[] };

/** The signed-in account, or null for guests. */
export async function getCurrentUser() {
  const { data } = await createClient().auth.getUser();
  return data.user;
}

/**
 * The team the signed-in account belongs to, with both partners (slot 0 = player_a,
 * slot 1 = player_b). Null when signed out or no team has been made yet.
 */
export async function getMyTeam(): Promise<TeamWithPartners | null> {
  const { data, error } = await createClient()
    .from("teams")
    .select("*, partners(*)")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { ...data, partners: [...data.partners].sort((a, b) => a.slot - b.slot) };
}

/** Makes a team for the signed-in account and returns its id. */
export async function createTeam(names: { a: string; b: string }): Promise<string> {
  const { data, error } = await createClient().rpc("create_team", {
    name_a: names.a,
    name_b: names.b,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (error) throw error;
  return data;
}
