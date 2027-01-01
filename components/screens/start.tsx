"use client";

import { useEffect, useState } from "react";
import { PrimaryButton, Screen, SecondaryButton } from "@/components/ui";
import { signInWithGoogle } from "@/lib/supabase/auth";
import { listBalls, nextCheckIn } from "@/lib/supabase/saved";
import type { ScreenProps } from "./types";

const STEPS = [
  "Choose a topic together",
  "Take turns answering, privately",
  "See your answers side by side and talk",
];

export function StartScreen({ state, dispatch, account }: ScreenProps) {
  const team = account.team;
  const [due, setDue] = useState(0);
  const [starting, setStarting] = useState(false);

  // Check-ins that have come due show up here, so the reminder lives in the app.
  useEffect(() => {
    if (!team) return;
    listBalls(team.id)
      .then((balls) => setDue(balls.filter((b) => (nextCheckIn(b)?.getTime() ?? Infinity) <= Date.now()).length))
      .catch(() => {});
  }, [team]);

  const welcome = team && state.names.a && state.names.b;

  return (
    <Screen align="end" className="pt-[clamp(36px,7vw,104px)]">
      <section className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
        <h1
          tabIndex={-1}
          data-screen-title
          className="font-display text-[clamp(64px,9vw,136px)] leading-[0.84] font-extrabold uppercase outline-none"
        >
          Who&apos;s got
          <br />
          the <span className="text-accent">ball?</span>
        </h1>
        <p className="max-w-[42ch] text-[19px] leading-normal text-muted">
          {welcome
            ? `Welcome back, ${state.names.a} and ${state.names.b}.`
            : "A short conversation for two, taking turns on one device."}{" "}
          Pick something that&apos;s weighing on you, answer on your own, then look at it together.
        </p>
      </section>

      <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5">
        {welcome && due > 0 && (
          <button
            type="button"
            onClick={() => dispatch({ type: "goHome" })}
            className="flex min-h-[60px] cursor-pointer items-center justify-between gap-4 rounded-md border-[1.5px] border-accent bg-transparent px-4.5 text-left text-[17px] font-medium text-ink"
          >
            {due === 1 ? "A check-in is due" : `${due} check-ins are due`}
            <span aria-hidden="true" className="text-accent">
              →
            </span>
          </button>
        )}
        <ol className="border-t border-line">
          {STEPS.map((step, i) => (
            <li key={step} className="grid grid-cols-[40px_minmax(0,1fr)] border-b border-line py-3 text-base">
              <span className="pt-[3px] font-mono text-xs text-accent">{String(i + 1).padStart(2, "0")}</span>
              {step}
            </li>
          ))}
        </ol>
        <PrimaryButton className="min-h-16 text-[26px]" onClick={() => dispatch({ type: "start" })}>
          Let&apos;s start
        </PrimaryButton>
        {welcome && due === 0 && (
          <SecondaryButton onClick={() => dispatch({ type: "goHome" })}>See who has what</SecondaryButton>
        )}
        {account.enabled && account.status === "guest" && (
          <SecondaryButton
            disabled={starting}
            onClick={() => {
              setStarting(true);
              signInWithGoogle("/").catch(() => setStarting(false));
            }}
          >
            {starting ? "Opening Google…" : "Have an account? Sign in with Google"}
          </SecondaryButton>
        )}
      </section>
    </Screen>
  );
}
