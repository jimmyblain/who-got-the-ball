"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PrimaryButton, SecondaryButton, Tag } from "@/components/ui";
import { withTransition } from "@/lib/motion";
import { CONVERSATION_STARTERS, QUESTIONS, picked, questionOptions } from "@/lib/content";
import type { SessionState } from "@/lib/session";
import type { ScreenProps } from "./types";

const TIMER_SECONDS = 120;

/** Each question with both people's answers as readable labels. */
function answerRows(state: SessionState) {
  const { names, answers } = state;
  return QUESTIONS.map((q) => {
    const options = questionOptions(q.key, names);
    const labels = (keys: string[]) => keys.map((k) => options.find((o) => o.key === k)?.label ?? k);
    const a = picked(answers[0], q.key);
    const b = picked(answers[1], q.key);
    // For multi-select questions, one shared pick is enough to count as common ground.
    return { q, a: labels(a), b: labels(b), same: a.some((k) => b.includes(k)) };
  });
}

export function RevealScreen({ state, dispatch, account }: ScreenProps) {
  // Guests are asked to sign in (and save) before naming the owner and planning.
  const decideOwner = () => dispatch({ type: "decideOwner", askToSave: account.enabled && account.status === "guest" });
  const rows = answerRows(state);
  const anyCommon = rows.some((r) => r.same);

  const [phrase, setPhrase] = useState(0);
  const [left, setLeft] = useState(TIMER_SECONDS);
  const [running, setRunning] = useState(false);
  // Once the timer starts, the screen turns into the timer view.
  const [talking, setTalking] = useState(false);
  const [endedEarly, setEndedEarly] = useState(false);

  // The timer stops by itself at 0:00.
  const ticking = running && left > 0;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [ticking]);

  // Each view is a new "page": start at the top and focus its title.
  const firstView = useRef(true);
  useLayoutEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, [talking]);

  const startTalking = () => {
    withTransition(() => {
      setLeft(TIMER_SECONDS);
      setEndedEarly(false);
      setRunning(true);
      setTalking(true);
    });
  };

  const starter = (
    <Starter phrase={CONVERSATION_STARTERS[phrase]} onNext={() => setPhrase((p) => (p + 1) % CONVERSATION_STARTERS.length)} />
  );
  const endButtons = (
    <>
      <PrimaryButton onClick={() => decideOwner()}>Decide who has the ball</PrimaryButton>
      <SecondaryButton onClick={() => dispatch({ type: "anotherTopic" })}>Talk about something else</SecondaryButton>
    </>
  );

  if (talking) {
    return (
      <TimerView
        state={state}
        rows={rows}
        left={left}
        ticking={ticking}
        onToggle={() => setRunning((r) => !r)}
        ended={endedEarly}
        onEnd={() => {
          setEndedEarly(true);
          setRunning(false);
          setLeft(0);
        }}
        onBack={() =>
          withTransition(() => {
            setRunning(false);
            setTalking(false);
          })
        }
        starter={starter}
        endButtons={endButtons}
      />
    );
  }

  const { names } = state;
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-wrap items-start gap-[clamp(28px,4vw,56px)] px-[clamp(20px,4vw,56px)] pt-[clamp(28px,5vw,64px)] pb-10">
      <section className="flex min-w-0 flex-[999_1_540px] flex-col">
        <h1
          tabIndex={-1}
          data-screen-title
          className="mb-[clamp(20px,3vw,32px)] font-display text-[clamp(52px,6.5vw,96px)] leading-[0.86] font-extrabold uppercase outline-none"
        >
          How you each
          <br />
          see it
        </h1>

        <table className="w-full table-fixed border-collapse text-left">
          <colgroup>
            <col className="w-[28%]" />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr className="border-t-[1.5px] border-b border-t-ink border-b-line font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
              <td className="py-2.5" />
              <th scope="col" className="py-2.5 pl-3.5 font-normal break-words">
                {names.a}
              </th>
              <th scope="col" className="py-2.5 pl-3.5 font-normal break-words">
                {names.b}
              </th>
            </tr>
          </thead>
          <tbody className="wgtb-stagger">
            {rows.map((r) => (
              <tr key={r.q.key} className="border-b border-line align-top">
                <th scope="row" className="py-4.5 font-normal">
                  <span className="flex flex-col items-start gap-2">
                    <span className="font-display text-xl leading-none font-bold uppercase">{r.q.revealLabel}</span>
                    <Tag kind={r.same ? "common" : "talk"} />
                  </span>
                </th>
                <td className="py-4.5 pl-3.5">
                  <AnswerList items={r.a} />
                </td>
                <td className="py-4.5 pl-3.5">
                  <AnswerList items={r.b} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-4.5 max-w-[56ch] text-base leading-normal text-muted">
          {anyCommon
            ? "You already share some ground here. Start from that, then talk through where you see it differently."
            : "You see this one differently, and that's exactly why it's worth talking about. Take it slowly."}
        </p>
      </section>

      <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
        <section className="flex flex-col gap-4 rounded-md border border-line bg-surface p-[clamp(18px,2.4vw,26px)]">
          <h2 className="font-display text-[28px] leading-none font-extrabold uppercase">Talk it through</h2>
          <p className="text-[15px] leading-normal text-muted">
            Take turns. Try to understand before you respond. If you&apos;re stuck, open with this:
          </p>
          {starter}
          <WhyTwoMinutes />
          <PrimaryButton onClick={startTalking}>Start the timer</PrimaryButton>
        </section>
        <SecondaryButton onClick={() => decideOwner()}>Already talked? Decide who has the ball</SecondaryButton>
        <SecondaryButton onClick={() => dispatch({ type: "anotherTopic" })}>Talk about something else</SecondaryButton>
      </aside>
    </main>
  );
}

function AnswerList({ items, size = "md" }: { items: string[]; size?: "sm" | "md" }) {
  const text = size === "md" ? "text-[clamp(16px,1.6vw,20px)]" : "text-[15px] sm:text-[17px]";
  return (
    <ul className={`flex flex-col gap-1.5 leading-[1.3] font-medium ${text}`}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Starter({ phrase, onNext }: { phrase: string; onNext: () => void }) {
  return (
    <div className="flex flex-col gap-1">
      <p key={phrase} className="animate-appear text-[19px] leading-[1.4] font-medium" aria-live="polite">
        &ldquo;{phrase}&rdquo;
      </p>
      <button
        type="button"
        onClick={onNext}
        className="min-h-11 cursor-pointer self-start bg-transparent p-0 font-mono text-xs tracking-[0.1em] text-accent uppercase"
      >
        Another way to start →
      </button>
    </div>
  );
}

function WhyTwoMinutes() {
  return (
    <details className="group border-t border-line pt-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-mono text-xs tracking-[0.1em] text-ink uppercase">
        <span aria-hidden="true" className="text-accent transition-transform duration-300 ease-soft group-open:rotate-90">
          ›
        </span>
        Why two minutes?
      </summary>
      <p className="animate-appear pt-1 text-[15px] leading-normal text-muted">
        Two minutes keeps you on this one thing. Share how you saw it and how it felt for you, not what went wrong
        before. You don&apos;t have to fix it all now. The point is to hear each other, and stopping on time keeps it
        from growing into something bigger.
      </p>
    </details>
  );
}

function TimerView({
  state,
  rows,
  left,
  ticking,
  ended,
  onToggle,
  onEnd,
  onBack,
  starter,
  endButtons,
}: {
  state: SessionState;
  rows: ReturnType<typeof answerRows>;
  left: number;
  ticking: boolean;
  ended: boolean;
  onToggle: () => void;
  onEnd: () => void;
  onBack: () => void;
  starter: ReactNode;
  endButtons: ReactNode;
}) {
  const done = left === 0;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  const side = (person: 0 | 1, className: string) => (
    <section className={`flex min-w-0 flex-col gap-4 ${className}`}>
      <h2 className="border-b-[1.5px] border-ink pb-2 font-display text-[26px] leading-none font-extrabold break-words uppercase">
        {person === 0 ? state.names.a : state.names.b}
      </h2>
      {rows.map((r) => (
        <div key={r.q.key} className="flex flex-col gap-1.5">
          <span className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">{r.q.revealLabel}</span>
          <AnswerList items={person === 0 ? r.a : r.b} size="sm" />
        </div>
      ))}
    </section>
  );

  return (
    <main className="mx-auto grid w-full max-w-[1200px] grid-cols-2 items-start gap-x-[clamp(16px,3vw,48px)] gap-y-8 px-[clamp(20px,4vw,56px)] pt-[clamp(24px,4vw,56px)] pb-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
      {side(0, "order-2 md:order-1")}

      <section className="order-1 col-span-2 flex flex-col items-center gap-5 text-center md:order-2 md:col-span-1">
        <h1
          tabIndex={-1}
          data-screen-title
          aria-label={done ? "Time's up" : `Timer, ${clock} left`}
          className="font-display text-[clamp(112px,16vw,220px)] leading-[0.8] font-extrabold tabular-nums outline-none"
        >
          {clock}
        </h1>
        {done ? (
          <p className="max-w-[34ch] animate-rise text-lg leading-normal" aria-live="polite">
            {ended ? "Timer stopped. Take a breath." : "That's two minutes. Take a breath."}
          </p>
        ) : (
          <div className="max-w-[40ch] text-left">{starter}</div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {!done && <SecondaryButton onClick={onToggle}>{ticking ? "Pause" : "Resume"}</SecondaryButton>}
          {!done && <SecondaryButton onClick={onEnd}>End timer early</SecondaryButton>}
          <SecondaryButton onClick={onBack}>Back to your answers</SecondaryButton>
        </div>
        {done && (
          <div className="flex w-full max-w-[420px] animate-rise flex-col gap-3 text-left [animation-delay:120ms]">
            {endButtons}
          </div>
        )}
      </section>

      {side(1, "order-3")}
    </main>
  );
}
