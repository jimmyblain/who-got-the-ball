"use client";

import { useState } from "react";
import { Bouncing, Column, GoogleButton, OptionRow, PrimaryButton, Screen, SecondaryButton, Title } from "@/components/ui";
import type { Account } from "@/lib/account";
import { signInWithGoogle } from "@/lib/supabase/auth";
import { saveCheckInPlan, setEmailReminders, type Frequency } from "@/lib/supabase/saved";
import type { ScreenProps } from "./types";

/** After talking it through, the two of them agree on one person who has the ball. */
export function OwnerScreen({ state, dispatch }: ScreenProps) {
  const { names, owner } = state;
  const chosen = owner === null ? null : owner === 0 ? names.a : names.b;

  return (
    <Screen>
      <Column className="gap-4">
        <Title>Who actually has the ball?</Title>
        <p className="max-w-[44ch] text-[17px] leading-normal text-muted">
          Decide this one together, and pick one of you. Having the ball doesn&apos;t mean doing all of it. It can
          mean being the one who keeps it moving and brings it up when it needs talking about.
        </p>
        <p className="max-w-[44ch] text-[17px] leading-normal text-muted">
          Leave what happened before out of it. This is about where it goes from here.
        </p>
      </Column>

      <Column className="gap-2">
        <div role="radiogroup" aria-label="Who has the ball" className="wgtb-stagger flex flex-col gap-2">
          {([0, 1] as const).map((slot) => (
            <OptionRow
              key={slot}
              label={slot === 0 ? names.a : names.b}
              checked={owner === slot}
              onSelect={() => dispatch({ type: "pickOwner", owner: slot })}
            />
          ))}
        </div>
        <PrimaryButton className="mt-3" disabled={owner === null} onClick={() => dispatch({ type: "confirmOwner" })}>
          {chosen ? `${chosen} has the ball` : "Pick one of you"}
        </PrimaryButton>
      </Column>
    </Screen>
  );
}

/** The agreed owner, a check-in plan when signed in, and where to go next. */
export function BallScreen({ state, dispatch, account }: ScreenProps) {
  const { names, owner } = state;
  const holder = owner === 1 ? names.b : names.a;
  const other = owner === 1 ? names.a : names.b;
  const longName = holder.length > 10;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] grow flex-wrap items-start gap-[clamp(28px,5vw,80px)] px-[clamp(20px,4vw,56px)] pt-[clamp(40px,7vw,104px)] pb-12">
      <section className="flex min-w-0 flex-[999_1_480px] flex-col gap-6.5">
        <h1
          tabIndex={-1}
          data-screen-title
          className={`font-display leading-[0.84] font-extrabold break-words uppercase outline-none ${
            longName ? "text-[clamp(40px,8vw,120px)]" : "text-[clamp(64px,10vw,148px)]"
          }`}
        >
          {holder} has
          <br />
          the <span className="text-accent">ball.</span>
        </h1>
        <p className="max-w-[48ch] text-lg leading-normal text-muted">
          From here on, {holder} keeps this one moving. {other}, you&apos;re still on the same team: if it needs
          talking about, either of you can bring it up.
        </p>
      </section>

      <section className="flex min-w-0 flex-[1_1_340px] flex-col gap-3">
        {account.status === "signed-in" ? (
          state.saved.ballId ? (
            <CheckInPlan ballId={state.saved.ballId} account={account} />
          ) : (
            <div className="rounded-md border border-line bg-surface p-[clamp(18px,2.4vw,26px)]">
              <Bouncing label="Saving who has the ball" />
            </div>
          )
        ) : account.enabled && account.status === "guest" ? (
          <SaveLater />
        ) : null}
        <PrimaryButton onClick={() => dispatch({ type: "anotherTopic" })}>Talk about something else</PrimaryButton>
        <SecondaryButton onClick={() => dispatch({ type: "reset" })}>
          {account.status === "signed-in" ? "We're done for now" : "We're done, clear our answers"}
        </SecondaryButton>
      </section>
    </main>
  );
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "7:00 PM" style, in the person's own locale. */
export function formatTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function describePlan(frequency: Frequency, weekday: number, time: string) {
  const every = frequency === "weekly" ? "every week" : "every two weeks";
  return `${WEEKDAYS[weekday]}s at ${formatTime(time)}, ${every}`;
}

/** Choose how often to check in on this ball, and whether to get an email too. */
function CheckInPlan({ ballId, account }: { ballId: string; account: Account }) {
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [weekday, setWeekday] = useState(new Date().getDay());
  const [time, setTime] = useState("19:00");
  const [email, setEmail] = useState(account.team?.email_reminders ?? false);
  const [status, setStatus] = useState<"editing" | "saving" | "saved" | "failed">("editing");

  if (status === "saved") {
    return (
      <section className="flex animate-rise flex-col gap-2 rounded-md border border-line bg-surface p-[clamp(18px,2.4vw,26px)]">
        <h2 className="font-display text-[28px] leading-none font-extrabold uppercase">Check-in set</h2>
        <p className="text-base leading-normal text-muted">
          {describePlan(frequency, weekday, time)}. Give it ten minutes, then come back here and say whether the ball
          stayed put or changed hands.
          {email ? " We'll email a reminder too." : ""}
        </p>
      </section>
    );
  }

  const label = "font-mono text-[11px] tracking-[0.12em] text-muted uppercase";
  const field =
    "h-12 rounded-md border-[1.5px] border-line bg-bg px-3 text-[17px] text-ink focus:border-ink focus:outline-none";

  return (
    <form
      className="flex flex-col gap-4 rounded-md border border-line bg-surface p-[clamp(18px,2.4vw,26px)]"
      onSubmit={async (e) => {
        e.preventDefault();
        setStatus("saving");
        try {
          await saveCheckInPlan(ballId, { frequency, weekday, time });
          if (account.team && email !== account.team.email_reminders) {
            await setEmailReminders(account.team.id, email);
            await account.refresh();
          }
          setStatus("saved");
        } catch {
          setStatus("failed");
        }
      }}
    >
      <h2 className="font-display text-[28px] leading-none font-extrabold uppercase">Check in on it</h2>
      <p className="text-[15px] leading-normal text-muted">
        Pick a regular time to ask: does the ball still sit with the same person?
      </p>
      <div role="radiogroup" aria-label="How often" className="wgtb-stagger flex flex-col gap-2">
        {(["weekly", "biweekly"] as const).map((f) => (
          <OptionRow
            key={f}
            label={f === "weekly" ? "Every week" : "Every two weeks"}
            checked={frequency === f}
            onSelect={() => setFrequency(f)}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-[150px] grow flex-col gap-2">
          <span className={label}>Day</span>
          <select className={field} value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
            {WEEKDAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[130px] grow flex-col gap-2">
          <span className={label}>Time</span>
          <input type="time" required className={field} value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
        <input
          type="checkbox"
          checked={email}
          onChange={(e) => setEmail(e.target.checked)}
          className="size-5 accent-[var(--color-accent)]"
        />
        Email us a reminder too
      </label>
      {status === "failed" && (
        <p role="alert" className="animate-appear text-[15px] text-accent">
          That didn&apos;t save. Check your connection and try again.
        </p>
      )}
      <PrimaryButton type="submit" disabled={status === "saving"}>
        {status === "saving" ? "Saving…" : "Set the check-in"}
      </PrimaryButton>
    </form>
  );
}

/** For guests: the one place after the owner step where an account adds something. */
function SaveLater() {
  const [starting, setStarting] = useState(false);
  return (
    <section className="flex flex-col gap-3 rounded-md border border-line bg-surface p-[clamp(18px,2.4vw,26px)]">
      <h2 className="font-display text-[28px] leading-none font-extrabold uppercase">Check in on it later?</h2>
      <p className="text-[15px] leading-normal text-muted">
        Sign in to save this and pick a regular time to check whether the ball stayed put.
      </p>
      <GoogleButton
        label="Continue with Google"
        className="self-start"
        busy={starting}
        onClick={() => {
          setStarting(true);
          signInWithGoogle("/").catch(() => setStarting(false));
        }}
      />
    </section>
  );
}
