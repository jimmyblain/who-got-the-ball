"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { GoogleButton, TopicBand } from "@/components/ui";
import { useAccount } from "@/lib/account";
import { withTransition } from "@/lib/motion";
import { loadSession, saveSession } from "@/lib/persist";
import {
  currentCategory,
  currentScenario,
  initialState,
  namesReady,
  sessionReducer,
  type SessionAction,
  type SessionState,
} from "@/lib/session";
import { signInWithGoogle } from "@/lib/supabase/auth";
import { pairName } from "@/lib/supabase/pairs";
import { loadCustomTopics, saveBall, saveConversation, saveCustomTopics } from "@/lib/supabase/saved";
import { createTeam } from "@/lib/supabase/teams";
import { HomeScreen } from "./screens/home";
import { NamesScreen } from "./screens/names";
import { BallScreen, OwnerScreen } from "./screens/owner";
import { PassScreen } from "./screens/pass";
import { RevealScreen } from "./screens/reveal";
import { SaveScreen } from "./screens/save";
import { StartScreen } from "./screens/start";
import { TeamsScreen } from "./screens/teams";
import { TopicScreen } from "./screens/topic";
import { TurnScreen } from "./screens/turn";

const SCREENS = {
  start: StartScreen,
  names: NamesScreen,
  topic: TopicScreen,
  pass: PassScreen,
  turn: TurnScreen,
  reveal: RevealScreen,
  save: SaveScreen,
  owner: OwnerScreen,
  ball: BallScreen,
  home: HomeScreen,
  teams: TeamsScreen,
};

/**
 * The whole session runs here, on a single page. Moving between
 * steps changes in-memory state only, so the browser's back button leaves the
 * app rather than stepping into the other person's answers.
 */
/** Which "page" a state is on: a new step, turn or question is a new screen. */
const screenKeyOf = (s: SessionState) => `${s.step}-${s.turn}-${s.question}`;

export function SessionApp() {
  const [state, rawDispatch] = useReducer(sessionReducer, initialState);
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  // When an action moves to a new screen, run it inside a view transition so the
  // old screen fades out and the new one settles in (see globals.css). Browsers
  // without view transitions just swap, and the new screen still rises in.
  const dispatch = useCallback((action: SessionAction) => {
    const before = stateRef.current;
    if (screenKeyOf(sessionReducer(before, action)) === screenKeyOf(before)) rawDispatch(action);
    else withTransition(() => rawDispatch(action));
  }, []);
  const account = useAccount();
  const isFirstRender = useRef(true);
  const restored = useRef(false);

  // Pick up where this tab left off (after a refresh or coming back from sign-in).
  useEffect(() => {
    const saved = loadSession();
    if (saved) rawDispatch({ type: "restore", state: saved });
    restored.current = true;
  }, []);

  useEffect(() => {
    if (restored.current) saveSession(state);
  }, [state]);

  // A signed-in couple gets their names and their own topics from the account.
  const team = account.team;
  const teamId = team?.id;
  useEffect(() => {
    if (!teamId) return;
    // A slow answer for a team that's no longer in use must not land in this one.
    let current = true;
    loadCustomTopics(teamId)
      .then((custom) => current && rawDispatch({ type: "loadCustom", custom }))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [teamId]);

  const namesEmpty = !state.names.a && !state.names.b && state.step !== "names";
  useEffect(() => {
    const [a, b] = team?.partners ?? [];
    if (namesEmpty && a && b) rawDispatch({ type: "useTeamNames", names: { a: a.name, b: b.name } });
  }, [team, namesEmpty]);

  // Signing in partway through keeps what's been made so far: once there are two
  // names, make the team, then save any topics the couple wrote themselves.
  const [syncError, setSyncError] = useState(false);
  const syncing = useRef(false);
  const [topicSync, setTopicSync] = useState(0);
  const savingTopics = useRef(false);
  const unsavedTopics =
    state.custom.categories.some((c) => !c.dbId) || state.custom.scenarios.some((s) => !s.dbId);
  const canMakeTeam = namesReady(state.names) && state.step !== "start" && state.step !== "names";
  useEffect(() => {
    if (account.status !== "signed-in" || savingTopics.current || syncing.current) return;
    if (!account.team && !canMakeTeam) return;
    if (account.team && !unsavedTopics) return;
    savingTopics.current = true;
    (async () => {
      let teamId = account.team?.id;
      if (!teamId) {
        teamId = await createTeam(state.names);
        await account.selectTeam(teamId);
      }
      if (unsavedTopics) rawDispatch({ type: "linkCustom", ...(await saveCustomTopics(teamId, state)) });
    })()
      .catch(() => setSyncError(true))
      .finally(() => {
        savingTopics.current = false;
        setTopicSync((n) => n + 1);
      });
  }, [account, state, unsavedTopics, canMakeTeam, topicSync]);

  // Once signed in, save the conversation (and then the ball) as the couple reaches those steps.
  useEffect(() => {
    if (account.status !== "signed-in" || syncing.current || savingTopics.current) return;
    const { step, saved, owner } = state;
    const needConversation = (step === "save" || step === "owner" || step === "ball") && !saved.conversationId;
    const needBall = step === "ball" && owner !== null && !saved.ballId;
    if (!needConversation && !needBall && step !== "save") return;

    syncing.current = true;
    (async () => {
      let teamId = account.team?.id;
      if (!teamId) {
        teamId = await createTeam(state.names);
        await account.selectTeam(teamId);
      }
      let conversationId = saved.conversationId;
      if (!conversationId) {
        const links = await saveCustomTopics(teamId, state);
        const linkAction = { type: "linkCustom", ...links } as const;
        rawDispatch(linkAction);
        conversationId = await saveConversation(teamId, sessionReducer(state, linkAction));
        rawDispatch({ type: "savedConversation", id: conversationId });
      }
      if (step === "save") dispatch({ type: "continueToOwner" });
      if (needBall && owner !== null) {
        const topic = currentScenario(state)?.text ?? "";
        rawDispatch({ type: "savedBall", id: await saveBall(teamId, conversationId, topic, owner) });
      }
      setSyncError(false);
    })()
      .catch(() => setSyncError(true))
      .finally(() => {
        syncing.current = false;
      });
  }, [account, state, dispatch]);

  // Each step and question is a new "page": start at the top and move focus to
  // its title so screen readers announce it.
  const screenKey = screenKeyOf(state);
  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, [screenKey]);

  const Current = SCREENS[state.step];
  const category = currentCategory(state);
  const scenario = currentScenario(state);
  const showTopic = category && scenario && !["start", "names", "topic", "home", "teams"].includes(state.step);
  const signedIn = account.status === "signed-in";
  const inFlow = !["start", "home", "teams"].includes(state.step);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="wgtb-header flex items-center justify-between gap-4 border-b border-line px-[clamp(20px,4vw,56px)] py-4">
        <span className="font-display text-[22px] leading-[0.9] font-extrabold uppercase">
          Who&apos;s got
          <br />
          the ball
        </span>
        <nav className="flex items-center gap-[clamp(14px,3vw,28px)]">
          {account.enabled && account.status === "guest" && <HeaderSignIn />}
          {signedIn && !inFlow && state.step !== "teams" && (
            // The pair in use; opens the teams screen to switch, rename, start a new one or sign out.
            <HeaderButton label="Your teams and account" onClick={() => dispatch({ type: "goTeams" })}>
              {account.team ? `${pairName(account.team).toUpperCase()} ▾` : "YOUR TEAMS ▾"}
            </HeaderButton>
          )}
          {inFlow && (
            <HeaderButton
              onClick={() => {
                if (state.step === "names" || window.confirm("Start over? Your names and answers will be cleared.")) {
                  dispatch({ type: "reset" });
                }
              }}
            >
              START OVER
            </HeaderButton>
          )}
          {(state.step === "home" || state.step === "teams") && (
            <HeaderButton onClick={() => dispatch({ type: "reset" })}>BACK</HeaderButton>
          )}
        </nav>
      </header>
      {showTopic && <TopicBand category={category.name} scenario={scenario.text} />}
      {syncError && (
        <p role="alert" className="border-b border-line px-[clamp(20px,4vw,56px)] py-3 text-[15px] text-accent">
          Something went wrong saving this to your account. Check your connection, then refresh to try again.
        </p>
      )}
      {/* Keyed per screen so each new screen plays its entrance. */}
      <div key={screenKey} className="wgtb-screen">
        <Current state={state} dispatch={dispatch} account={account} />
      </div>
    </div>
  );
}

/** Always in the top bar for guests, so they can save what they've made at any point. */
function HeaderSignIn() {
  const [busy, setBusy] = useState(false);
  return (
    <GoogleButton
      shortLabel="Sign in"
      busy={busy}
      onClick={() => {
        setBusy(true);
        signInWithGoogle("/").catch(() => setBusy(false));
      }}
    />
  );
}

function HeaderButton({ children, onClick, label }: { children: string; onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="min-h-11 max-w-[48vw] cursor-pointer truncate bg-transparent p-0 font-mono text-xs tracking-[0.1em] text-muted"
    >
      {children}
    </button>
  );
}
