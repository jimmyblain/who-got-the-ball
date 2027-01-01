import {
  CATEGORIES,
  MAX_PICKS,
  QUESTIONS,
  emptyAnswers,
  picked,
  type Answers,
  type Category,
  type QuestionKey,
  type Scenario,
  type WhoKey,
} from "@/lib/content";

/**
 * Session state for two people taking turns on one device. Everything lives in memory on this device;
 * nothing is sent anywhere.
 *
 * Flow: start → names → topic → pass (person one) → turn → pass (person two)
 * → turn → reveal → [save: sign-in prompt for guests] → owner (name who has the ball)
 * → ball (the result, plus a check-in plan when signed in). "home" lists a signed-in
 * couple's balls and check-ins. The same "pass" screen is used before each turn.
 *
 * The state is kept in sessionStorage (lib/persist.ts), so a refresh or the trip out
 * to Google sign-in and back doesn't lose it.
 */

export type Step = "start" | "names" | "topic" | "pass" | "turn" | "reveal" | "save" | "owner" | "ball" | "home" | "teams";

export type Turn = 0 | 1;

/** A scenario the couple wrote themselves, inside a built-in or their own topic. */
export type CustomScenario = Scenario & { categorySlug: string; dbId?: string };

export type CustomCategory = { slug: string; name: string; dbId?: string };

export type SessionState = {
  step: Step;
  names: { a: string; b: string };
  categorySlug: string | null;
  scenarioId: string | null;
  /**
   * Topics and scenarios the couple made themselves. They last for the whole visit
   * (kept when you pick another topic) so they can come back to them; once accounts
   * exist these are what gets saved to the profile.
   */
  custom: { categories: CustomCategory[]; scenarios: CustomScenario[] };
  /** Whose turn it is: 0 = first person (names.a), 1 = second person (names.b). */
  turn: Turn;
  /** Index into QUESTIONS for the current turn. */
  question: number;
  answers: [Answers, Answers];
  /** Who the two of them agreed has the ball, after talking it through. */
  owner: Turn | null;
  /** Database ids once this conversation and its ball are saved to an account. */
  saved: { conversationId?: string; ballId?: string };
};

export type SessionAction =
  | { type: "restore"; state: SessionState }
  | { type: "start" }
  | { type: "goHome" }
  | { type: "goTeams" }
  | { type: "switchPair"; names: { a: string; b: string } }
  | { type: "setNames"; names: { a: string; b: string } }
  | { type: "useTeamNames"; names: { a: string; b: string } }
  | { type: "loadCustom"; custom: SessionState["custom"] }
  | { type: "linkCustom"; categories: Record<string, string>; scenarios: Record<string, string> }
  | { type: "savedConversation"; id: string }
  | { type: "savedBall"; id: string }
  | { type: "continueToOwner" }
  | { type: "setName"; person: "a" | "b"; value: string }
  | { type: "confirmNames" }
  | { type: "pickCategory"; slug: string }
  | { type: "addCategory"; name: string }
  | { type: "pickScenario"; id: string }
  | { type: "addScenario"; text: string }
  | { type: "renameCategory"; slug: string; name: string }
  | { type: "removeCategory"; slug: string }
  | { type: "renameScenario"; id: string; text: string }
  | { type: "removeScenario"; id: string }
  | { type: "confirmTopic" }
  | { type: "beginTurn" }
  | { type: "answer"; key: QuestionKey; value: string }
  | { type: "next" }
  | { type: "back" }
  | { type: "decideOwner"; askToSave: boolean }
  | { type: "pickOwner"; owner: Turn }
  | { type: "confirmOwner" }
  | { type: "anotherTopic" }
  | { type: "reset" };

export const MAX_NAME_LENGTH = 20;
export const MAX_TOPIC_LENGTH = 40;
export const MAX_SCENARIO_LENGTH = 90;

export const initialState: SessionState = {
  step: "start",
  names: { a: "", b: "" },
  categorySlug: null,
  scenarioId: null,
  custom: { categories: [], scenarios: [] },
  turn: 0,
  question: 0,
  answers: [emptyAnswers(), emptyAnswers()],
  owner: null,
  saved: {},
};

export function namesReady(names: SessionState["names"]): boolean {
  return names.a.trim() !== "" && names.b.trim() !== "";
}

/** Built-in topics plus the ones this couple made, each with its own scenarios added. */
export function allCategories(state: SessionState): Category[] {
  const withCustom = (c: Category): Category => ({
    ...c,
    scenarios: [...c.scenarios, ...state.custom.scenarios.filter((s) => s.categorySlug === c.slug)],
  });
  const own = state.custom.categories.map(
    (c): Category => ({
      slug: c.slug,
      name: c.name,
      description: "A topic you made",
      prompt: `What's been coming up around ${c.name.toLowerCase()}?`,
      scenarios: [],
    }),
  );
  return [...CATEGORIES, ...own].map(withCustom);
}

export function currentCategory(state: SessionState): Category | undefined {
  return allCategories(state).find((c) => c.slug === state.categorySlug);
}

export function currentScenario(state: SessionState): Scenario | undefined {
  return currentCategory(state)?.scenarios.find((s) => s.id === state.scenarioId);
}

export function currentPicks(state: SessionState): string[] {
  return picked(state.answers[state.turn], QUESTIONS[state.question].key);
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case "restore":
      return action.state;

    case "start":
      return { ...state, step: "names" };

    case "goHome":
      return { ...initialState, step: "home", names: state.names, custom: state.custom };

    case "goTeams":
      return { ...initialState, step: "teams", names: state.names, custom: state.custom };

    // Moving to another pair (or a new one): nothing from the last pair carries over.
    case "switchPair":
      return { ...initialState, names: action.names, step: namesReady(action.names) ? "start" : "names" };

    case "setNames":
      return { ...state, names: action.names };

    // A signed-in couple's names come from their team, so they don't retype them.
    case "useTeamNames":
      if (namesReady(state.names)) return state;
      return { ...state, names: action.names };

    // The couple's own topics saved to their account, merged with any made this visit.
    case "loadCustom": {
      // The account's saved topics replace any saved ones held here (they may be
      // another team's); topics written but not yet saved stay.
      const unsavedCats = state.custom.categories.filter((c) => !c.dbId);
      const unsavedScns = state.custom.scenarios.filter((s) => !s.dbId);
      return {
        ...state,
        custom: {
          categories: [...action.custom.categories, ...unsavedCats],
          scenarios: [...action.custom.scenarios, ...unsavedScns],
        },
      };
    }

    case "linkCustom":
      return {
        ...state,
        custom: {
          categories: state.custom.categories.map((c) => ({ ...c, dbId: c.dbId ?? action.categories[c.slug] })),
          scenarios: state.custom.scenarios.map((s) => ({ ...s, dbId: s.dbId ?? action.scenarios[s.id] })),
        },
      };

    case "savedConversation":
      return { ...state, saved: { ...state.saved, conversationId: action.id } };

    case "savedBall":
      return { ...state, saved: { ...state.saved, ballId: action.id } };

    case "continueToOwner":
      if (state.step !== "save") return state;
      return { ...state, step: "owner" };

    case "setName":
      return {
        ...state,
        names: { ...state.names, [action.person]: action.value.slice(0, MAX_NAME_LENGTH) },
      };

    case "confirmNames":
      if (!namesReady(state.names)) return state;
      return {
        ...state,
        names: { a: state.names.a.trim(), b: state.names.b.trim() },
        step: "topic",
      };

    case "pickCategory":
      if (state.categorySlug === action.slug) return state;
      if (!allCategories(state).some((c) => c.slug === action.slug)) return state;
      return { ...state, categorySlug: action.slug, scenarioId: null };

    case "addCategory": {
      const name = action.name.trim().slice(0, MAX_TOPIC_LENGTH);
      if (!name) return state;
      const existing = allCategories(state).find((c) => c.name.toLowerCase() === name.toLowerCase());
      if (existing) return { ...state, categorySlug: existing.slug, scenarioId: null };
      const slug = `custom-${Date.now().toString(36)}`;
      return {
        ...state,
        custom: { ...state.custom, categories: [...state.custom.categories, { slug, name }] },
        categorySlug: slug,
        scenarioId: null,
      };
    }

    case "pickScenario":
      if (!currentCategory(state)?.scenarios.some((s) => s.id === action.id)) return state;
      return { ...state, scenarioId: action.id };

    case "addScenario": {
      const category = currentCategory(state);
      const text = action.text.trim().slice(0, MAX_SCENARIO_LENGTH);
      if (!category || !text) return state;
      const existing = category.scenarios.find((s) => s.text.toLowerCase() === text.toLowerCase());
      if (existing) return { ...state, scenarioId: existing.id };
      const id = `custom-scenario-${Date.now().toString(36)}`;
      return {
        ...state,
        custom: {
          ...state.custom,
          scenarios: [...state.custom.scenarios, { id, text, categorySlug: category.slug }],
        },
        scenarioId: id,
      };
    }

    // Editing the couple's own topics. Built-in ones can't be changed.
    case "renameCategory": {
      const name = action.name.trim().slice(0, MAX_TOPIC_LENGTH);
      if (!name) return state;
      return {
        ...state,
        custom: {
          ...state.custom,
          categories: state.custom.categories.map((c) => (c.slug === action.slug ? { ...c, name } : c)),
        },
      };
    }

    case "removeCategory": {
      const picked = state.categorySlug === action.slug;
      return {
        ...state,
        custom: {
          categories: state.custom.categories.filter((c) => c.slug !== action.slug),
          scenarios: state.custom.scenarios.filter((s) => s.categorySlug !== action.slug),
        },
        categorySlug: picked ? null : state.categorySlug,
        scenarioId: picked ? null : state.scenarioId,
      };
    }

    case "renameScenario": {
      const text = action.text.trim().slice(0, MAX_SCENARIO_LENGTH);
      if (!text) return state;
      return {
        ...state,
        custom: {
          ...state.custom,
          scenarios: state.custom.scenarios.map((s) => (s.id === action.id ? { ...s, text } : s)),
        },
      };
    }

    case "removeScenario":
      return {
        ...state,
        custom: { ...state.custom, scenarios: state.custom.scenarios.filter((s) => s.id !== action.id) },
        scenarioId: state.scenarioId === action.id ? null : state.scenarioId,
      };

    case "confirmTopic":
      if (!currentScenario(state)) return state;
      return {
        ...state,
        step: "pass",
        turn: 0,
        question: 0,
        answers: [emptyAnswers(), emptyAnswers()],
        owner: null,
        saved: {},
      };

    case "beginTurn":
      return { ...state, step: "turn", question: 0 };

    case "answer": {
      const q = QUESTIONS[state.question];
      if (state.step !== "turn" || q.key !== action.key) return state;
      const mine = state.answers[state.turn];
      let updated: Answers;
      if (action.key === "who") {
        updated = { ...mine, who: action.value as WhoKey };
      } else {
        // Multi-select: choosing again removes it; a new pick past the limit is ignored.
        const list = mine[action.key];
        if (list.includes(action.value)) {
          updated = { ...mine, [action.key]: list.filter((v) => v !== action.value) };
        } else if (list.length >= MAX_PICKS) {
          return state;
        } else {
          updated = { ...mine, [action.key]: [...list, action.value] };
        }
      }
      const answers: [Answers, Answers] = [...state.answers];
      answers[state.turn] = updated;
      return { ...state, answers };
    }

    case "next":
      if (state.step !== "turn" || currentPicks(state).length === 0) return state;
      if (state.question < QUESTIONS.length - 1) return { ...state, question: state.question + 1 };
      if (state.turn === 0) return { ...state, step: "pass", turn: 1, question: 0 };
      return { ...state, step: "reveal" };

    // Only steps back within the current person's own questions, so the second
    // person can never reach the first person's answers.
    case "back":
      if (state.step !== "turn" || state.question === 0) return state;
      return { ...state, question: state.question - 1 };

    case "decideOwner":
      if (state.step !== "reveal") return state;
      return { ...state, step: action.askToSave ? "save" : "owner" };

    case "pickOwner":
      if (state.step !== "owner") return state;
      return { ...state, owner: action.owner };

    case "confirmOwner":
      if (state.step !== "owner" || state.owner === null) return state;
      return { ...state, step: "ball" };

    case "anotherTopic":
      return {
        ...initialState,
        step: "topic",
        names: state.names,
        custom: state.custom,
      };

    case "reset":
      return initialState;
  }
}
