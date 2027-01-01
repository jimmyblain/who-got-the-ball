"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { accountsEnabled } from "@/lib/supabase/env";
import { getMyTeam, type TeamWithPartners } from "@/lib/supabase/teams";

export type Account = {
  /** False when Supabase isn't configured: the app runs guest-only. */
  enabled: boolean;
  status: "loading" | "guest" | "signed-in";
  user: User | null;
  team: TeamWithPartners | null;
  /** The last Google sign-in came back with an error. */
  signinFailed: boolean;
  refresh: () => Promise<void>;
};

/** Who is signed in on this device, and their team. */
export function useAccount(): Account {
  const [status, setStatus] = useState<Account["status"]>(accountsEnabled ? "loading" : "guest");
  const [user, setUser] = useState<User | null>(null);
  const [team, setTeam] = useState<TeamWithPartners | null>(null);
  // The sign-in callback adds ?signin=failed on error.
  const [signinFailed] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("signin") === "failed",
  );

  const refresh = useCallback(async () => {
    if (!accountsEnabled) return;
    try {
      const { data } = await createClient().auth.getUser();
      setUser(data.user);
      setTeam(data.user ? await getMyTeam() : null);
      setStatus(data.user ? "signed-in" : "guest");
    } catch {
      setStatus("guest");
    }
  }, []);

  useEffect(() => {
    // Tidy ?signin=... out of the address once it has been read.
    const url = new URL(window.location.href);
    if (url.searchParams.has("signin")) {
      url.searchParams.delete("signin");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    if (!accountsEnabled) return;
    // Loads the account once on mount; refresh() sets state when it resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setUser(null);
        setTeam(null);
        setStatus("guest");
      }
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  return { enabled: accountsEnabled, status, user, team, signinFailed, refresh };
}
