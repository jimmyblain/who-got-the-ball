"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * Starts Google sign-in. The browser leaves the app and comes back through
 * /auth/callback, which then sends the person to `next` (a same-site path).
 */
export async function signInWithGoogle(next: string = "/") {
  const supabase = createClient();
  const callback = new URL("/auth/callback", window.location.origin);
  callback.searchParams.set("next", next);

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString() },
  });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await createClient().auth.signOut();
  if (error) throw error;
}
