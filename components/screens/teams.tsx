"use client";

import { useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/ui";
import { MAX_NAME_LENGTH } from "@/lib/session";
import { signOut } from "@/lib/supabase/auth";
import { pairName, renamePair } from "@/lib/supabase/pairs";
import type { TeamWithPartners } from "@/lib/supabase/teams";
import type { ScreenProps } from "./types";

/**
 * Every pair on this account: switch between them, fix their names, or start a new
 * one. Each pair keeps its own topics, conversations and check-ins.
 */
export function TeamsScreen({ dispatch, account }: ScreenProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const namesOf = (t: TeamWithPartners) => ({ a: t.partners[0]?.name ?? "", b: t.partners[1]?.name ?? "" });

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(false);
    try {
      await work();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-wrap items-start gap-[clamp(28px,5vw,80px)] px-[clamp(20px,4vw,56px)] pt-[clamp(28px,5vw,72px)] pb-12">
      <section className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
        <h1
          tabIndex={-1}
          data-screen-title
          className="font-display text-[clamp(52px,7vw,104px)] leading-[0.86] font-extrabold uppercase outline-none"
        >
          Your teams
        </h1>
        <p className="max-w-[44ch] text-[17px] leading-normal text-muted">
          A team is the two people talking things through. Keep a separate team for each relationship: what you
          save in one never shows up in another.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {account.user?.email && <span className="self-center text-[15px] text-muted">{account.user.email}</span>}
          <SecondaryButton
            onClick={() => {
              void signOut().then(() => dispatch({ type: "reset" }));
            }}
          >
            Sign out
          </SecondaryButton>
        </div>
      </section>

      <section className="flex min-w-0 flex-[1_1_420px] flex-col gap-3">
        <ul className="wgtb-stagger flex flex-col border-t-[1.5px] border-ink">
          {account.teams.map((t) => {
            const current = t.id === account.team?.id;
            return (
              <li key={t.id} className="flex flex-col gap-3 border-b border-line py-4">
                {editing === t.id ? (
                  <RenameForm
                    names={namesOf(t)}
                    busy={busy}
                    onCancel={() => setEditing(null)}
                    onSave={(names) =>
                      run(async () => {
                        await renamePair(t.id, names);
                        await account.refresh();
                        if (current) dispatch({ type: "setNames", names: { a: names.a.trim(), b: names.b.trim() } });
                        setEditing(null);
                      })
                    }
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-display text-[28px] leading-none font-bold break-words uppercase">
                        {pairName(t)}
                      </span>
                      {current && <span className="text-[15px] text-accent">Playing now</span>}
                    </span>
                    <span className="flex gap-2">
                      <SecondaryButton onClick={() => setEditing(t.id)}>Edit names</SecondaryButton>
                      {!current && (
                        <SecondaryButton
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              dispatch({ type: "switchPair", names: namesOf(t) });
                              await account.selectTeam(t.id);
                            })
                          }
                        >
                          Switch
                        </SecondaryButton>
                      )}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {error && (
          <p role="alert" className="animate-appear text-[15px] text-accent">
            That didn&apos;t save. Check your connection and try again.
          </p>
        )}
        <PrimaryButton
          className="mt-2"
          disabled={busy}
          onClick={() =>
            run(async () => {
              dispatch({ type: "switchPair", names: { a: "", b: "" } });
              await account.selectTeam(null);
            })
          }
        >
          Start a new team
        </PrimaryButton>
        {account.team && (
          <SecondaryButton onClick={() => dispatch({ type: "goHome" })}>
            See who has what for {pairName(account.team)}
          </SecondaryButton>
        )}
      </section>
    </main>
  );
}

function RenameForm({
  names,
  busy,
  onSave,
  onCancel,
}: {
  names: { a: string; b: string };
  busy: boolean;
  onSave: (names: { a: string; b: string }) => void;
  onCancel: () => void;
}) {
  const [a, setA] = useState(names.a);
  const [b, setB] = useState(names.b);
  const ready = a.trim() !== "" && b.trim() !== "";
  const field =
    "h-12 min-w-0 rounded-md border-[1.5px] border-line bg-surface px-3.5 font-display text-[22px] font-bold text-ink uppercase focus:border-ink focus:outline-none";
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSave({ a, b });
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <input aria-label="First person" autoFocus className={field} value={a} maxLength={MAX_NAME_LENGTH} onChange={(e) => setA(e.target.value)} />
        <input aria-label="Second person" className={field} value={b} maxLength={MAX_NAME_LENGTH} onChange={(e) => setB(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <SecondaryButton type="submit" disabled={!ready || busy} className="border-ink">
          {busy ? "Saving…" : "Save names"}
        </SecondaryButton>
        <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
      </div>
    </form>
  );
}
