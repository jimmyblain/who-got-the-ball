"use client";

import { useState } from "react";
import { AddField, Column, ListOption, PrimaryButton, Screen, Title } from "@/components/ui";
import {
  MAX_SCENARIO_LENGTH,
  MAX_TOPIC_LENGTH,
  allCategories,
  currentCategory,
} from "@/lib/session";
import {
  deleteCustomCategory,
  deleteCustomScenario,
  renameCustomCategory,
  renameCustomScenario,
} from "@/lib/supabase/saved";
import type { ScreenProps } from "./types";

export function TopicScreen({ state, dispatch, account }: ScreenProps) {
  const categories = allCategories(state);
  const category = currentCategory(state);
  const ownSlugs = new Set(state.custom.categories.map((c) => c.slug));
  const ownScenarioIds = new Set(state.custom.scenarios.map((s) => s.id));
  const builtIn = categories.filter((c) => !ownSlugs.has(c.slug));
  const own = categories.filter((c) => ownSlugs.has(c.slug));
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const signedIn = account.status === "signed-in";
  const dbIdOfCategory = (slug: string) => state.custom.categories.find((c) => c.slug === slug)?.dbId;
  const dbIdOfScenario = (id: string) => state.custom.scenarios.find((s) => s.id === id)?.dbId;

  /** Changes the account copy first (when there is one), then the session. */
  const change = async (remote: (() => Promise<void>) | null, local: () => void) => {
    setError(false);
    try {
      if (signedIn && remote) await remote();
      local();
      setEditing(null);
    } catch {
      setError(true);
    }
  };

  const categoryButton = (c: (typeof categories)[number]) => {
    const on = c.slug === state.categorySlug;
    return (
      <button
        key={c.slug}
        type="button"
        aria-pressed={on}
        onClick={() => dispatch({ type: "pickCategory", slug: c.slug })}
        className={`flex min-h-[72px] w-full cursor-pointer flex-col items-start gap-1 rounded-md border-[1.5px] px-4.5 py-3.5 text-left ${
          on ? "border-ink bg-ink text-on-accent" : "border-line bg-transparent text-ink"
        }`}
      >
        <span className="font-display text-[26px] leading-none font-bold uppercase">{c.name}</span>
        <span className="text-sm opacity-85">{c.description}</span>
      </button>
    );
  };

  const builtInScenarios = category?.scenarios.filter((s) => !ownScenarioIds.has(s.id)) ?? [];
  const ownScenarios = category?.scenarios.filter((s) => ownScenarioIds.has(s.id)) ?? [];

  return (
    <Screen>
      <Column className="gap-4.5">
        <Title>What&apos;s weighing down the team?</Title>
        <div className="flex flex-col gap-2">{builtIn.map(categoryButton)}</div>

        {own.length > 0 && (
          <div className="wgtb-stagger flex flex-col gap-2 border-t border-line pt-4.5">
            {own.map((c) =>
              editing === c.slug ? (
                <EditRow
                  key={c.slug}
                  label="Topic name"
                  value={c.name}
                  maxLength={MAX_TOPIC_LENGTH}
                  onCancel={() => setEditing(null)}
                  onSave={(name) => {
                    const id = dbIdOfCategory(c.slug);
                    void change(id ? () => renameCustomCategory(id, name.trim()) : null, () =>
                      dispatch({ type: "renameCategory", slug: c.slug, name }),
                    );
                  }}
                  onRemove={() => {
                    if (!window.confirm(`Remove "${c.name}" and everything you wrote under it?`)) return;
                    const id = dbIdOfCategory(c.slug);
                    void change(id ? () => deleteCustomCategory(id) : null, () =>
                      dispatch({ type: "removeCategory", slug: c.slug }),
                    );
                  }}
                />
              ) : (
                <div key={c.slug} className="flex items-stretch gap-2">
                  <div className="min-w-0 grow">{categoryButton(c)}</div>
                  <EditButton name={c.name} onClick={() => setEditing(c.slug)} />
                </div>
              ),
            )}
          </div>
        )}

        <AddField
          id="new-topic"
          label="Or make your own topic"
          placeholder="e.g. The kids, Our car, Family visits"
          maxLength={MAX_TOPIC_LENGTH}
          button="Add"
          onAdd={(name) => dispatch({ type: "addCategory", name })}
        />
        {error && (
          <p role="alert" className="animate-appear animate-appear text-[15px] text-accent">
            That change didn&apos;t save. Check your connection and try again.
          </p>
        )}
      </Column>

      <Column className="gap-2.5">
        {category ? (
          // Keyed by topic so a new list of scenarios eases in when the topic changes.
          <div key={category.slug} className="flex flex-col gap-2.5">
            <h2 id="scenario-prompt" className="mb-1.5 animate-appear font-mono text-xs font-medium tracking-[0.12em] text-muted uppercase">
              {category.prompt}
            </h2>
            {category.scenarios.length > 0 && (
              <div role="radiogroup" aria-labelledby="scenario-prompt" className="wgtb-stagger flex flex-col border-t-[1.5px] border-ink">
                {builtInScenarios.map((s) => (
                  <ListOption
                    key={s.id}
                    label={s.text}
                    checked={s.id === state.scenarioId}
                    onSelect={() => dispatch({ type: "pickScenario", id: s.id })}
                  />
                ))}
                {ownScenarios.map((s, i) => (
                  // The first of their own gets a heavier line, to set them apart from the built-in ones.
                  <div
                    key={s.id}
                    className={builtInScenarios.length > 0 && i === 0 ? "border-t-[1.5px] border-muted/60" : ""}
                  >
                    {editing === s.id ? (
                      <div className="border-b border-line py-2">
                        <EditRow
                          label="What's been coming up"
                          value={s.text}
                          maxLength={MAX_SCENARIO_LENGTH}
                          onCancel={() => setEditing(null)}
                          onSave={(text) => {
                            const id = dbIdOfScenario(s.id);
                            void change(id ? () => renameCustomScenario(id, text.trim()) : null, () =>
                              dispatch({ type: "renameScenario", id: s.id, text }),
                            );
                          }}
                          onRemove={() => {
                            if (!window.confirm(`Remove "${s.text}"?`)) return;
                            const id = dbIdOfScenario(s.id);
                            void change(id ? () => deleteCustomScenario(id) : null, () =>
                              dispatch({ type: "removeScenario", id: s.id }),
                            );
                          }}
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 border-b border-line">
                        <div className="min-w-0 grow [&>button]:w-full [&>button]:border-b-0">
                          <ListOption
                            label={s.text}
                            checked={s.id === state.scenarioId}
                            onSelect={() => dispatch({ type: "pickScenario", id: s.id })}
                          />
                        </div>
                        <EditButton name={s.text} onClick={() => setEditing(s.id)} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="mt-2">
              <AddField
                // A new key per topic clears anything half-typed when the topic changes.
                key={category.slug}
                id="new-scenario"
                label={category.scenarios.length > 0 ? "Not on the list? Write your own" : "Write what's been coming up"}
                placeholder="e.g. Getting groceries in"
                maxLength={MAX_SCENARIO_LENGTH}
                button="Add"
                onAdd={(text) => dispatch({ type: "addScenario", text })}
              />
            </div>
            <PrimaryButton
              className="mt-3.5"
              disabled={!state.scenarioId}
              onClick={() => dispatch({ type: "confirmTopic" })}
            >
              This one
            </PrimaryButton>
          </div>
        ) : (
          <p className="border-t border-line py-5 text-base leading-normal text-muted">
            Pick an area first, then the thing inside it you want to talk about. If yours isn&apos;t here, make
            your own.
          </p>
        )}
      </Column>
    </Screen>
  );
}

function EditButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Edit "${name}"`}
      className="min-h-11 shrink-0 cursor-pointer rounded-md border-[1.5px] border-line bg-transparent px-3.5 font-mono text-xs tracking-[0.1em] text-ink uppercase"
    >
      Edit
    </button>
  );
}

/** Rename in place, or remove. */
function EditRow({
  label,
  value,
  maxLength,
  onSave,
  onRemove,
  onCancel,
}: {
  label: string;
  value: string;
  maxLength: number;
  onSave: (value: string) => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(value);
  const small = "min-h-11 cursor-pointer rounded-md border-[1.5px] px-3.5 font-mono text-xs tracking-[0.1em] uppercase";
  return (
    <form
      className="flex animate-appear flex-col gap-2 rounded-md border-[1.5px] border-ink p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSave(text);
      }}
    >
      <input
        aria-label={label}
        autoFocus
        value={text}
        maxLength={maxLength}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onCancel()}
        className="h-12 rounded-md border-[1.5px] border-line bg-surface px-3.5 text-[17px] text-ink focus:border-ink focus:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!text.trim()} className={`${small} border-ink bg-ink text-on-accent disabled:opacity-45`}>
          Save
        </button>
        <button type="button" onClick={onCancel} className={`${small} border-line bg-transparent text-ink`}>
          Cancel
        </button>
        <button type="button" onClick={onRemove} className={`${small} ml-auto border-line bg-transparent text-accent`}>
          Remove
        </button>
      </div>
    </form>
  );
}
