"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * The Google OAuth web client (Google Cloud project "Whos Got The Ball"). Not a
 * secret: it's what Google's sign-in prompt identifies the app with.
 */
const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ??
  "144395761540-c4gro8taqa3fmuar2pr59dsct2ek8j3e.apps.googleusercontent.com";

/** Thrown when the person closes Google's prompt themselves. Callers just re-enable their button. */
export class SignInCancelled extends Error {
  constructor() {
    super("Sign-in cancelled");
  }
}

/**
 * Starts Google sign-in and, once signed in, loads `next` (a same-site path).
 *
 * First choice is Google's own prompt on this page, which names this site
 * rather than the Supabase address. If Google can't show it (blocked, cooling
 * down after a dismissal, or an address Google doesn't know, like a preview
 * build), it falls back to the full-page redirect through Supabase.
 */
export async function signInWithGoogle(next: string = "/") {
  try {
    const signedIn = await signInWithGooglePrompt();
    if (signedIn) {
      window.location.assign(next);
      return;
    }
  } catch (error) {
    if (error instanceof SignInCancelled) throw error;
    // Anything else: fall through to the redirect.
  }
  await signInWithGoogleRedirect(next);
}

/** Full-page redirect through Supabase; comes back via /auth/callback. */
export async function signInWithGoogleRedirect(next: string = "/") {
  const callback = new URL("/auth/callback", window.location.origin);
  callback.searchParams.set("next", next);

  const { error } = await createClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString() },
  });
  if (error) throw error;
}

export async function signOut() {
  window.google?.accounts.id.disableAutoSelect();
  const { error } = await createClient().auth.signOut();
  if (error) throw error;
}

// Google Identity Services ---------------------------------------------------

type PromptMoment = {
  isNotDisplayed?: () => boolean;
  isSkippedMoment: () => boolean;
  getSkippedReason?: () => string;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          prompt: (listener?: (moment: PromptMoment) => void) => void;
          cancel: () => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

let gisLoading: Promise<void> | undefined;

function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  gisLoading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoading = undefined;
      reject(new Error("Couldn't load Google sign-in"));
    };
    document.head.appendChild(script);
  });
  return gisLoading;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Shows Google's sign-in prompt and hands the result to Supabase.
 * Resolves true when signed in, false when Google couldn't show the prompt.
 */
async function signInWithGooglePrompt(): Promise<boolean> {
  await loadGoogleIdentity();
  const gis = window.google!.accounts.id;

  // Supabase checks the raw nonce against the hashed one Google signs into the token.
  const nonce = crypto.randomUUID();
  const hashedNonce = await sha256Hex(nonce);

  return new Promise<boolean>((resolve, reject) => {
    let settled = false;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    gis.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: hashedNonce,
      use_fedcm_for_prompt: true,
      auto_select: false,
      cancel_on_tap_outside: false,
      context: "signin",
      callback: async ({ credential }: { credential: string }) => {
        const { error } = await createClient().auth.signInWithIdToken({
          provider: "google",
          token: credential,
          nonce,
        });
        settle(() => (error ? reject(error) : resolve(true)));
      },
    });

    // If Google never reports back, free the button rather than leave it spinning.
    window.setTimeout(() => settle(() => reject(new SignInCancelled())), 120_000);

    gis.prompt((moment) => {
      // Google is phasing out the "not displayed" signal under FedCM; keep both paths.
      if (moment.isNotDisplayed?.()) {
        settle(() => resolve(false));
      } else if (moment.isSkippedMoment()) {
        const reason = moment.getSkippedReason?.();
        if (reason === "user_cancel" || reason === "tap_outside") {
          settle(() => reject(new SignInCancelled()));
        } else {
          settle(() => resolve(false));
        }
      }
    });
  });
}
