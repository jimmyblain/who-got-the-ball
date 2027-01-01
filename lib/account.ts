"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { accountsEnabled } from "@/lib/supabase/env";
import { getMyTeams } from "@/lib/supabase/pairs";
import type { TeamWithPartners } from "@/lib/supabase/teams";

/** Which pair this device last used, so it opens on the same one. */
const PAIR_KEY = "wgtb-pair";

export type Account = {
  /** False when Supabase isn't configured: the app runs guest-only. */
  enabled: boolean;
  status: "loading" | "guest" | "signed-in";
  user: User | null;
  /** Every pair this sign-in holds. */
  teams: TeamWithPartners[];
  /** The pair in use, or null for guests and while starting a new pair. */
  team: TeamWithPartners | null;
  /** The last Google sign-in came back with an error. */
  signinFailed: boolean;
  refresh: () => Promise<void>;
  /** Switch to a pair, or pass null to start a new one (made once names are entered). */
  selectTeam: (id: string | null) => Promise<void>;
};

function storedPair(): string | null | undefined {
  try {
    const v = window.localStorage.getItem(PAIR_KEY);
    return v === null ? undefined : v === "new" ? null : v;
  } catch {
    return undefined;
  }
}

function storePair(id: string | null) {
  try {
    window.localStorage.setItem(PAIR_KEY, id ?? "new");
  } catch {
    // Not essential.
  }
}

/** Who is signed in on this device, their pairs and the one in use. */
export function useAccount(): Account {
  const [status, setStatus] = useState<Account["status"]>(accountsEnabled ? "loading" : "guest");
  const [user, setUser] = useState<User | null>(null);
  const [teams, setTeams] = useState<TeamWithPartners[]>([]);
  // undefined = nothing chosen yet (use the first pair); null = starting a new pair.
  const [selected, setSelected] = useState<string | null | undefined>(undefined);
  // The sign-in callback adds ?signin=failed on error.
  const [signinFailed] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("signin") === "failed",
  );

  const refresh = useCallback(async () => {
    if (!accountsEnabled) return;
    try {
      const { data } = await createClient().auth.getUser();
      setUser(data.user);
      setTeams(data.user ? await getMyTeams() : []);
      setStatus(data.user ? "signed-in" : "guest");
    } catch {
      setStatus("guest");
    }
  }, []);

  const selectTeam = useCallback(
    async (id: string | null) => {
      storePair(id);
      setSelected(id);
      await refresh();
    },
    [refresh],
  );

  useEffect(() => {
    // Tidy ?signin=... out of the address once it has been read.
    const url = new URL(window.location.href);
    if (url.searchParams.has("signin")) {
      url.searchParams.delete("signin");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    if (!accountsEnabled) return;
    // Loads the account once on mount; these set state when they resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(storedPair());
    void refresh();
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setUser(null);
        setTeams([]);
        setStatus("guest");
      }
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  // Nothing chosen yet: the first pair. A pair that was just made may not be in the
  // list until the refresh finishes, so never fall back to a different pair then.
  const team =
    selected === undefined
      ? (teams[0] ?? null)
      : selected === null
        ? null
        : (teams.find((t) => t.id === selected) ?? null);

  return { enabled: accountsEnabled, status, user, teams, team, signinFailed, refresh, selectTeam };
}
