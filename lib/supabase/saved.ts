"use client";

import { picked, type Answers } from "@/lib/content";
import type { SessionState, Turn } from "@/lib/session";
import { currentCategory, currentScenario } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

/**
 * Saving a signed-in couple's play: their own topics, each conversation and its
 * answers, the ball someone owns, its check-in plan and check-ins. Every write is
 * scoped by team_id and row level security.
 */

/** For reads and inserts that return rows. */
function check<R extends { data: unknown; error: unknown }>(res: R): NonNullable<R["data"]> {
  if (res.error) throw res.error;
  if (res.data === null || res.data === undefined) throw new Error("Nothing came back");
  return res.data as NonNullable<R["data"]>;
}

/** For writes that return nothing. */
function ok({ error }: { error: unknown }) {
  if (error) throw error;
}

/** The couple's own topics and scenarios, shaped for the session. */
export async function loadCustomTopics(teamId: string): Promise<SessionState["custom"]> {
  const supabase = createClient();
  const [cats, scns] = await Promise.all([
    supabase.from("custom_categories").select("*").eq("team_id", teamId).order("created_at"),
    supabase.from("custom_scenarios").select("*").eq("team_id", teamId).order("created_at"),
  ]);
  const categories = check(cats).map((c) => ({ slug: `db-${c.id}`, name: c.name, dbId: c.id }));
  const slugFor = new Map(categories.map((c) => [c.dbId, c.slug]));
  const scenarios = check(scns).map((s) => ({
    id: `db-${s.id}`,
    text: s.text,
    dbId: s.id,
    categorySlug: s.category_slug ?? slugFor.get(s.custom_category_id ?? "") ?? "",
  }));
  return { categories, scenarios: scenarios.filter((s) => s.categorySlug) };
}

/**
 * Saves any topics made this visit that aren't in the account yet. Returns the new
 * database ids keyed by their session slug / id.
 */
export async function saveCustomTopics(teamId: string, state: SessionState) {
  const supabase = createClient();
  const categories: Record<string, string> = {};
  const scenarios: Record<string, string> = {};

  for (const c of state.custom.categories) {
    if (c.dbId) continue;
    const row = check(
      await supabase.from("custom_categories").insert({ team_id: teamId, name: c.name }).select("id").single(),
    );
    categories[c.slug] = row.id;
  }
  const catId = (slug: string) =>
    state.custom.categories.find((c) => c.slug === slug)?.dbId ?? categories[slug];

  for (const s of state.custom.scenarios) {
    if (s.dbId) continue;
    const own = catId(s.categorySlug);
    const row = check(
      await supabase
        .from("custom_scenarios")
        .insert({
          team_id: teamId,
          text: s.text,
          category_slug: own ? null : s.categorySlug,
          custom_category_id: own ?? null,
        })
        .select("id")
        .single(),
    );
    scenarios[s.id] = row.id;
  }
  return { categories, scenarios };
}

/** Saves the conversation and both answers. Custom topics must be saved first. */
export async function saveConversation(teamId: string, state: SessionState): Promise<string> {
  const supabase = createClient();
  const category = currentCategory(state);
  const scenario = currentScenario(state);
  if (!category || !scenario) throw new Error("No topic picked");

  const ownCat = state.custom.categories.find((c) => c.slug === category.slug);
  const ownScn = state.custom.scenarios.find((s) => s.id === scenario.id);

  const conversation = check(
    await supabase
      .from("conversations")
      .insert({
        team_id: teamId,
        category_slug: ownCat ? null : category.slug,
        custom_category_id: ownCat?.dbId ?? null,
        scenario_id: ownScn ? null : scenario.id,
        custom_scenario_id: ownScn?.dbId ?? null,
        topic_text: scenario.text,
        completed_at: new Date().toISOString(),
      })
      .select("id")
      .single(),
  );

  const row = (slot: Turn, a: Answers) => ({
    conversation_id: conversation.id,
    team_id: teamId,
    slot,
    who: a.who ?? "not_sure",
    why: picked(a, "why"),
    help: picked(a, "expectation"),
  });
  ok(await supabase.from("conversation_answers").insert([row(0, state.answers[0]), row(1, state.answers[1])]));
  return conversation.id;
}

export async function saveBall(teamId: string, conversationId: string | undefined, topic: string, owner: Turn) {
  const supabase = createClient();
  const ball = check(
    await supabase
      .from("balls")
      .insert({ team_id: teamId, conversation_id: conversationId ?? null, topic_text: topic })
      .select("id")
      .single(),
  );
  ok(await supabase.from("ball_holders").insert({ ball_id: ball.id, team_id: teamId, slot: owner }));
  return ball.id;
}

export type Frequency = "weekly" | "biweekly";

export async function saveCheckInPlan(
  ballId: string,
  plan: { frequency: Frequency; weekday: number; time: string },
) {
  ok(
    await createClient()
      .from("balls")
      .update({
        checkin_frequency: plan.frequency,
        checkin_weekday: plan.weekday,
        checkin_time: plan.time,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      .eq("id", ballId),
  );
}

export async function setEmailReminders(teamId: string, on: boolean) {
  ok(await createClient().from("teams").update({ email_reminders: on }).eq("id", teamId));
}

export type BallWithHistory = Tables<"balls"> & {
  ball_holders: Tables<"ball_holders">[];
  ball_check_ins: Tables<"ball_check_ins">[];
};

/** Open balls, newest first, with who held each one and when they checked in. */
export async function listBalls(teamId: string): Promise<BallWithHistory[]> {
  const rows = check(
    await createClient()
      .from("balls")
      .select("*, ball_holders(*), ball_check_ins(*)")
      .eq("team_id", teamId)
      .is("closed_at", null)
      .order("created_at", { ascending: false }),
  );
  return rows.map((b) => ({
    ...b,
    ball_holders: [...b.ball_holders].sort((x, y) => x.started_at.localeCompare(y.started_at)),
    ball_check_ins: [...b.ball_check_ins].sort((x, y) => y.checked_in_at.localeCompare(x.checked_in_at)),
  }));
}

/** Records a check-in. When the ball changed hands, closes the old holder and opens the new one. */
export async function checkIn(ball: BallWithHistory, holder: Turn) {
  const supabase = createClient();
  const current = ball.ball_holders.find((h) => h.ended_at === null);
  const changed = current?.slot !== holder;
  const now = new Date().toISOString();
  if (changed) {
    if (current) ok(await supabase.from("ball_holders").update({ ended_at: now }).eq("id", current.id));
    ok(await supabase.from("ball_holders").insert({ ball_id: ball.id, team_id: ball.team_id, slot: holder, started_at: now }));
  }
  ok(await supabase.from("ball_check_ins").insert({ ball_id: ball.id, team_id: ball.team_id, owner_changed: changed, checked_in_at: now }));
}

export async function closeBall(ballId: string) {
  ok(await createClient().from("balls").update({ closed_at: new Date().toISOString() }).eq("id", ballId));
}

/**
 * When the next check-in is due, in this browser's time: the first planned weekday
 * and time after the last check-in (or after the ball was made), a week later for
 * every-two-weeks plans that would otherwise come too soon. Null without a plan.
 */
export function nextCheckIn(ball: BallWithHistory): Date | null {
  if (ball.checkin_weekday === null || !ball.checkin_time || !ball.checkin_frequency) return null;
  const last = new Date(ball.ball_check_ins[0]?.checked_in_at ?? ball.created_at);
  const [h, m] = ball.checkin_time.split(":").map(Number);
  const due = new Date(last);
  due.setHours(h, m, 0, 0);
  const ahead = (ball.checkin_weekday - due.getDay() + 7) % 7;
  due.setDate(due.getDate() + ahead);
  if (due <= last) due.setDate(due.getDate() + 7);
  if (ball.checkin_frequency === "biweekly" && due.getTime() - last.getTime() < 13 * 24 * 3600 * 1000) {
    due.setDate(due.getDate() + 7);
  }
  return due;
}

/** Renames or deletes one of the couple's own topics or scenarios in their account. */
export async function renameCustomCategory(id: string, name: string) {
  ok(await createClient().from("custom_categories").update({ name }).eq("id", id));
}
export async function deleteCustomCategory(id: string) {
  // Its scenarios go with it (on delete cascade); past conversations keep their wording.
  ok(await createClient().from("custom_categories").delete().eq("id", id));
}
export async function renameCustomScenario(id: string, text: string) {
  ok(await createClient().from("custom_scenarios").update({ text }).eq("id", id));
}
export async function deleteCustomScenario(id: string) {
  ok(await createClient().from("custom_scenarios").delete().eq("id", id));
}

/** Deletes a ball with its holders and check-ins, and the conversation it came from. */
export async function deleteBall(ball: BallWithHistory) {
  const supabase = createClient();
  ok(await supabase.from("balls").delete().eq("id", ball.id));
  if (ball.conversation_id) ok(await supabase.from("conversations").delete().eq("id", ball.conversation_id));
}

export type PastConversation = Tables<"conversations"> & { conversation_answers: Tables<"conversation_answers">[] };

/** Saved conversations that didn't go on to a ball (for example, stopped before naming an owner). */
export async function listLooseConversations(teamId: string): Promise<PastConversation[]> {
  const supabase = createClient();
  const [convs, balls] = await Promise.all([
    supabase
      .from("conversations")
      .select("*, conversation_answers(*)")
      .eq("team_id", teamId)
      .order("created_at", { ascending: false }),
    supabase.from("balls").select("conversation_id").eq("team_id", teamId),
  ]);
  const withBall = new Set(check(balls).map((b) => b.conversation_id));
  return check(convs).filter((c) => !withBall.has(c.id));
}

export async function deleteConversation(id: string) {
  ok(await createClient().from("conversations").delete().eq("id", id));
}
