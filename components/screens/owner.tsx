import { Column, OptionRow, PrimaryButton, Screen, SecondaryButton, Title } from "@/components/ui";
import type { ScreenProps } from "./types";

/** After talking it through, the two of them agree on one person who has the ball. */
export function OwnerScreen({ state, dispatch }: ScreenProps) {
  const { names, owner } = state;
  const chosen = owner === null ? null : owner === 0 ? names.a : names.b;

  return (
    <Screen>
      <Column className="gap-4">
        <Title>Who actually has the ball?</Title>
        <p className="max-w-[44ch] text-[17px] leading-normal text-muted">
          Decide this one together, and pick one of you. Having the ball doesn&apos;t mean doing all of it. It can
          mean being the one who keeps it moving and brings it up when it needs talking about.
        </p>
        <p className="max-w-[44ch] text-[17px] leading-normal text-muted">
          Leave what happened before out of it. This is about where it goes from here.
        </p>
      </Column>

      <Column className="gap-2">
        <div role="radiogroup" aria-label="Who has the ball" className="flex flex-col gap-2">
          {([0, 1] as const).map((slot) => (
            <OptionRow
              key={slot}
              label={slot === 0 ? names.a : names.b}
              checked={owner === slot}
              onSelect={() => dispatch({ type: "pickOwner", owner: slot })}
            />
          ))}
        </div>
        <PrimaryButton className="mt-3" disabled={owner === null} onClick={() => dispatch({ type: "confirmOwner" })}>
          {chosen ? `${chosen} has the ball` : "Pick one of you"}
        </PrimaryButton>
      </Column>
    </Screen>
  );
}

/** The agreed owner, and where to go next. */
export function BallScreen({ state, dispatch }: ScreenProps) {
  const { names, owner } = state;
  const holder = owner === 1 ? names.b : names.a;
  const other = owner === 1 ? names.a : names.b;
  const longName = holder.length > 10;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] grow flex-col gap-6.5 px-[clamp(20px,4vw,56px)] pt-[clamp(40px,8vw,120px)] pb-12">
      <h1
        tabIndex={-1}
        data-screen-title
        className={`font-display leading-[0.84] font-extrabold break-words uppercase outline-none ${
          longName ? "text-[clamp(40px,8vw,120px)]" : "text-[clamp(64px,10vw,148px)]"
        }`}
      >
        {holder} has
        <br />
        the <span className="text-accent">ball.</span>
      </h1>
      <p className="max-w-[48ch] text-lg leading-normal text-muted">
        From here on, {holder} keeps this one moving. {other}, you&apos;re still on the same team: if it needs
        talking about, either of you can bring it up.
      </p>
      <div className="flex w-full max-w-[420px] flex-col gap-3">
        <PrimaryButton onClick={() => dispatch({ type: "anotherTopic" })}>Talk about something else</PrimaryButton>
        <SecondaryButton onClick={() => dispatch({ type: "reset" })}>We&apos;re done, clear our answers</SecondaryButton>
      </div>
    </main>
  );
}
