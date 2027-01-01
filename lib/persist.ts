import type { SessionState } from "@/lib/session";

/**
 * Keeps the session in sessionStorage so a refresh, or the trip out to Google
 * sign-in and back, doesn't lose it. sessionStorage is per tab and is cleared when
 * the tab closes, so answers don't linger on a shared device.
 */
const KEY = "wgtb-session-v1";

export function loadSession(): SessionState | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as SessionState;
    // Older or damaged data: start fresh rather than break.
    if (!state || typeof state.step !== "string" || !state.answers || !state.custom || !state.saved) return null;
    return state;
  } catch {
    return null;
  }
}

export function saveSession(state: SessionState) {
  try {
    if (state.step === "start" && !state.names.a && !state.names.b) {
      window.sessionStorage.removeItem(KEY);
    } else {
      window.sessionStorage.setItem(KEY, JSON.stringify(state));
    }
  } catch {
    // Storage can be full or blocked (private browsing); the app still works without it.
  }
}
