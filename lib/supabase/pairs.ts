"use client";

import { createClient } from "@/lib/supabase/client";
import type { TeamWithPartners } from "@/lib/supabase/teams";

/**
 * One sign-in can hold several pairs (teams), e.g. a couple and a co-parent. Each
 * pair keeps its own topics, conversations, balls and check-ins, all scoped by team_id.
 */
export async function getMyTeams(): Promise<TeamWithPartners[]> {
  const { data, error } = await createClient()
    .from("teams")
    .select("*, partners(*)")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data.map((t) => ({ ...t, partners: [...t.partners].sort((a, b) => a.slot - b.slot) }));
}

/** Renames the two people in a pair. Past answers follow, since they're stored by slot. */
export async function renamePair(teamId: string, names: { a: string; b: string }) {
  const supabase = createClient();
  for (const [slot, name] of [
    [0, names.a],
    [1, names.b],
  ] as const) {
    const { error } = await supabase.from("partners").update({ name: name.trim() }).eq("team_id", teamId).eq("slot", slot);
    if (error) throw error;
  }
}

export function pairName(team: TeamWithPartners) {
  return team.partners.map((p) => p.name).join(" & ");
}
