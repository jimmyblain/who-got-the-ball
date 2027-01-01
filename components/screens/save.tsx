"use client";

import { useState } from "react";
import { Bouncing, Column, GoogleButton, Screen, SecondaryButton, Title } from "@/components/ui";
import { signInWithGoogle } from "@/lib/supabase/auth";
import type { ScreenProps } from "./types";

/**
 * Before naming the owner: a guest can sign in to save this conversation and plan
 * check-ins, or carry on without saving. The session is kept in the tab, so the
 * trip out to Google and back picks up right here.
 */
export function SaveScreen({ dispatch, account }: ScreenProps) {
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(account.signinFailed);

  if (account.status !== "guest") {
    return (
      <Screen>
        <Column className="gap-8">
          <Title>Saving your conversation</Title>
          <Bouncing label={account.status === "loading" ? "Checking your account" : "Saving what you both said"} />
        </Column>
      </Screen>
    );
  }

  return (
    <Screen>
      <Column className="gap-4">
        <Title>Keep this going</Title>
        <p className="max-w-[44ch] text-[17px] leading-normal text-muted">
          Sign in to save what you both said, name who has the ball, and set a time to check in on it. One account
          is for the two of you.
        </p>
        <p className="max-w-[44ch] text-[17px] leading-normal text-muted">
          Without an account you can still name who has the ball, but nothing is saved once you close this.
        </p>
      </Column>

      <Column className="gap-3">
        {failed && (
          <p role="alert" className="animate-appear text-[15px] leading-normal text-accent">
            Sign-in didn&apos;t go through. You can try again.
          </p>
        )}
        <GoogleButton
          label="Continue with Google"
          className="self-start"
          busy={starting}
          onClick={() => {
            setStarting(true);
            setFailed(false);
            signInWithGoogle("/").catch(() => {
              setStarting(false);
              setFailed(true);
            });
          }}
        />
        <SecondaryButton onClick={() => dispatch({ type: "continueToOwner" })}>Not now, keep going without saving</SecondaryButton>
      </Column>
    </Screen>
  );
}
