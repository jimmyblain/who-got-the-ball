"use client";

import { useCallback, useEffect, useState } from "react";
import { OptionRow, PrimaryButton, SecondaryButton } from "@/components/ui";
import type { Turn } from "@/lib/session";
import {
  checkIn,
  deleteBall,
  deleteConversation,
  listBalls,
  listLooseConversations,
  nextCheckIn,
  type BallWithHistory,
  type PastConversation,
} from "@/lib/supabase/saved";
import { describePlan } from "./owner";
import type { ScreenProps } from "./types";

const dateFmt: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };

function fmtDate(iso: string | Date) {
  return new Date(iso).toLocaleDateString(undefined, dateFmt);
}

/** A signed-in couple's balls: who has each one, when to check in, and how it's moved. */
export function HomeScreen({ state, dispatch, account }: ScreenProps) {
  const team = account.team;
  const [balls, setBalls] = useState<BallWithHistory[] | null>(null);
  const [loose, setLoose] = useState<PastConversation[]>([]);
  const [failed, setFailed] = useState(false);
  // "Due" is judged against the time this screen opened.
  const [now] = useState(() => Date.now());

  const load = useCallback(async () => {
    if (!team) return;
    try {
      const [b, c] = await Promise.all([listBalls(team.id), listLooseConversations(team.id)]);
      setBalls(b);
      setLoose(c);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [team]);

  useEffect(() => {
    // Fetches on arrival; load() sets state when it resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const name = (slot: number) => (slot === 0 ? state.names.a : state.names.b);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-[clamp(24px,3vw,40px)] px-[clamp(20px,4vw,56px)] pt-[clamp(28px,5vw,72px)] pb-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1
          tabIndex={-1}
          data-screen-title
          className="font-display text-[clamp(52px,7vw,104px)] leading-[0.86] font-extrabold uppercase outline-none"
        >
          Who has what
        </h1>
        <PrimaryButton className="w-full max-w-[360px]" onClick={() => dispatch({ type: "anotherTopic" })}>
          Talk about something new
        </PrimaryButton>
      </div>

      {account.status === "loading" || (team && balls === null && !failed) ? (
        <p className="text-base text-muted">Loading&hellip;</p>
      ) : failed ? (
        <p role="alert" className="animate-appear text-base text-accent">
          Couldn&apos;t load this. Check your connection and refresh.
        </p>
      ) : (!balls || balls.length === 0) && loose.length === 0 ? (
        <p className="max-w-[48ch] border-t border-line pt-5 text-lg leading-normal text-muted">
          Nothing here yet. Once you&apos;ve talked something through and named who has the ball, it shows up here
          with its check-ins.
        </p>
      ) : (
        <>
          {balls && balls.length > 0 && (
            <ul className="wgtb-stagger grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))]">
              {balls.map((ball) => (
                <BallCard key={ball.id} ball={ball} name={name} now={now} onChanged={load} />
              ))}
            </ul>
          )}
          {loose.length > 0 && <LooseConversations items={loose} onChanged={load} />}
        </>
      )}
    </main>
  );
}

function BallCard({
  ball,
  name,
  now,
  onChanged,
}: {
  ball: BallWithHistory;
  name: (slot: number) => string;
  now: number;
  onChanged: () => Promise<void>;
}) {
  const current = ball.ball_holders.find((h) => h.ended_at === null);
  const due = nextCheckIn(ball);
  const isDue = due !== null && due.getTime() <= now;
  const [checking, setChecking] = useState(false);
  const [holder, setHolder] = useState<Turn | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(false);
    try {
      await work();
      await onChanged();
      setChecking(false);
      setHolder(null);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-col gap-4 rounded-md border border-line bg-surface p-[clamp(18px,2.4vw,26px)]">
      <div className="flex flex-col gap-2">
        {isDue && (
          <span className="self-start rounded-[3px] border border-accent bg-accent px-[7px] py-1 font-mono text-[10px] leading-[1.3] tracking-[0.06em] text-on-accent uppercase">
            Check-in due
          </span>
        )}
        <h2 className="font-display text-[28px] leading-[1.02] font-bold uppercase">{ball.topic_text}</h2>
        {current && (
          <p className="text-lg">
            <span className="font-semibold">{name(current.slot)}</span> has the ball
            <span className="text-muted"> since {fmtDate(current.started_at)}</span>
          </p>
        )}
        <p className="text-[15px] leading-normal text-muted">
          {ball.checkin_frequency && ball.checkin_weekday !== null && ball.checkin_time
            ? `Check-ins: ${describePlan(ball.checkin_frequency as "weekly" | "biweekly", ball.checkin_weekday, ball.checkin_time.slice(0, 5))}.${
                due && !isDue ? ` Next: ${fmtDate(due)}.` : ""
              }`
            : "No check-in time set."}
        </p>
      </div>

      {checking ? (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <p className="font-display text-xl leading-tight font-bold uppercase">Who has the ball now?</p>
          <div role="radiogroup" aria-label="Who has the ball now" className="flex flex-col gap-2">
            {([0, 1] as const).map((slot) => (
              <OptionRow
                key={slot}
                label={current?.slot === slot ? `${name(slot)}, still` : name(slot)}
                checked={holder === slot}
                onSelect={() => setHolder(slot)}
              />
            ))}
          </div>
          <div className="mt-1 flex gap-2">
            <SecondaryButton onClick={() => setChecking(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              className="grow"
              disabled={holder === null || busy}
              onClick={() => holder !== null && run(() => checkIn(ball, holder))}
            >
              {busy ? "Saving…" : "Save check-in"}
            </PrimaryButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <SecondaryButton className={isDue ? "border-accent" : ""} onClick={() => setChecking(true)}>
            Check in now
          </SecondaryButton>
          <SecondaryButton
            className="text-accent"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Delete this, with its check-ins and the conversation it came from? This can't be undone.")) {
                void run(() => deleteBall(ball));
              }
            }}
          >
            Delete
          </SecondaryButton>
        </div>
      )}
      {error && (
        <p role="alert" className="animate-appear text-[15px] text-accent">
          That didn&apos;t save. Try again.
        </p>
      )}

      {ball.ball_holders.length > 0 && (
        <details className="group border-t border-line pt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-mono text-xs tracking-[0.1em] uppercase">
            <span aria-hidden="true" className="text-accent group-open:rotate-90">
              ›
            </span>
            How it&apos;s moved
          </summary>
          <ol className="flex flex-col gap-1.5 pt-1 text-[15px]">
            {[...ball.ball_holders].reverse().map((h) => (
              <li key={h.id} className="flex justify-between gap-3">
                <span>{name(h.slot)}</span>
                <span className="text-muted">
                  {fmtDate(h.started_at)} – {h.ended_at ? fmtDate(h.ended_at) : "now"}
                </span>
              </li>
            ))}
          </ol>
          {ball.ball_check_ins.length > 0 && (
            <p className="pt-2 text-[13px] text-muted">
              Last check-in {fmtDate(ball.ball_check_ins[0].checked_in_at)}
            </p>
          )}
        </details>
      )}
    </li>
  );
}

/** Conversations saved before anyone was named as owner. */
function LooseConversations({ items, onChanged }: { items: PastConversation[]; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-[28px] leading-none font-extrabold uppercase">Talked about, no owner yet</h2>
      <ul className="flex flex-col border-t border-line">
        {items.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
            <span className="min-w-0">
              <span className="text-[17px] font-medium">{c.topic_text}</span>
              <span className="text-muted"> · {fmtDate(c.created_at)}</span>
            </span>
            <SecondaryButton
              className="text-accent"
              disabled={busy === c.id}
              onClick={async () => {
                if (!window.confirm("Delete this conversation and both sets of answers? This can't be undone.")) return;
                setBusy(c.id);
                setError(false);
                try {
                  await deleteConversation(c.id);
                  await onChanged();
                } catch {
                  setError(true);
                } finally {
                  setBusy(null);
                }
              }}
            >
              Delete
            </SecondaryButton>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="animate-appear text-[15px] text-accent">
          That didn&apos;t delete. Try again.
        </p>
      )}
    </section>
  );
}
