import type { ButtonHTMLAttributes, ReactNode } from "react";

function cx(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/** Two columns that wrap: side by side on desktop, stacked on narrow screens. */
export function Screen({
  children,
  align = "start",
  className,
}: {
  children: ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  return (
    <main
      className={cx(
        "mx-auto flex w-full max-w-[1200px] flex-wrap gap-[clamp(28px,5vw,80px)] px-[clamp(20px,4vw,56px)] pt-[clamp(28px,5vw,72px)] pb-12",
        align === "end" ? "items-end" : "items-start",
        className,
      )}
    >
      {children}
    </main>
  );
}

export function Column({ children, wide, className }: { children: ReactNode; wide?: boolean; className?: string }) {
  return (
    <section
      className={cx(
        "flex min-w-0 flex-col",
        wide ? "flex-[999_1_520px]" : "flex-[1_1_380px]",
        className,
      )}
    >
      {children}
    </section>
  );
}

/**
 * A small label above a title. Use only when it adds something the title
 * can't, e.g. naming the topic a question refers to. Not for decoration.
 */
export function Kicker({ children }: { children: ReactNode }) {
  return <span className="font-mono text-xs tracking-[0.12em] text-muted uppercase">{children}</span>;
}

export function Title({ children, size = "page" }: { children: ReactNode; size?: "page" | "hero" }) {
  return (
    <h1
      tabIndex={-1}
      data-screen-title
      className={cx(
        "m-0 font-display font-extrabold uppercase outline-none",
        size === "hero"
          ? "text-[clamp(64px,10vw,148px)] leading-[0.84]"
          : "text-[clamp(52px,7vw,104px)] leading-[0.86]",
      )}
    >
      {children}
    </h1>
  );
}

export function PrimaryButton({
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        "flex min-h-[60px] cursor-pointer items-center justify-between gap-7 rounded-md bg-accent px-5.5 text-left font-display text-2xl leading-none font-extrabold text-on-accent uppercase disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      <span aria-hidden="true">→</span>
    </button>
  );
}

export function SecondaryButton({
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        "min-h-12 cursor-pointer rounded-md border-[1.5px] border-line bg-transparent px-4.5 font-mono text-xs tracking-[0.1em] text-ink uppercase",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** The selection mark: a ring for one choice, a square box for several. Coral fill when on. */
function Ring({ on, square }: { on: boolean; square?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "size-[18px] shrink-0",
        square ? "rounded-[3px]" : "rounded-full",
        on ? (square ? "border-[9px] border-accent" : "border-[6px] border-accent") : "border-[1.5px] border-current",
      )}
    />
  );
}

/**
 * A full-width choice row. Single choice: use inside role="radiogroup".
 * With `multi`, it's a checkbox inside role="group".
 */
export function OptionRow({
  label,
  checked,
  onSelect,
  multi,
  disabled,
}: {
  label: string;
  checked: boolean;
  onSelect: () => void;
  multi?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cx(
        "flex min-h-[60px] cursor-pointer items-center gap-3.5 rounded-md border-[1.5px] px-4.5 py-2.5 text-left text-[17px] font-medium disabled:cursor-not-allowed disabled:opacity-45",
        checked ? "border-ink bg-ink text-on-accent" : "border-line bg-transparent text-ink",
      )}
    >
      <Ring on={checked} square={multi} />
      {label}
    </button>
  );
}

/**
 * The topic being talked about, kept in view from the first handover to the
 * reveal so nobody loses track of what "this" means in a question.
 */
export function TopicBand({ category, scenario }: { category: string; scenario: string }) {
  return (
    <div className="border-b border-line bg-surface px-[clamp(20px,4vw,56px)] py-3.5">
      <p className="mx-auto flex w-full max-w-[1200px] flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-xs tracking-[0.12em] text-muted uppercase">{category}</span>
        <span className="font-display text-[clamp(24px,3vw,34px)] leading-[1.05] font-bold uppercase">
          {scenario}
        </span>
      </p>
    </div>
  );
}

/** A one-line text field with a button beside it, for writing your own topic or scenario. */
export function AddField({
  id,
  label,
  placeholder,
  maxLength,
  button,
  onAdd,
}: {
  id: string;
  label: string;
  placeholder: string;
  maxLength: number;
  button: string;
  onAdd: (value: string) => void;
}) {
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const input = e.currentTarget.elements.namedItem(id) as HTMLInputElement;
        if (!input.value.trim()) return;
        onAdd(input.value);
        input.value = "";
      }}
    >
      <label htmlFor={id} className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          name={id}
          type="text"
          autoComplete="off"
          maxLength={maxLength}
          placeholder={placeholder}
          className="h-12 min-w-0 grow rounded-md border-[1.5px] border-line bg-surface px-3.5 text-[17px] text-ink placeholder:text-muted/60 focus:border-ink focus:outline-none"
        />
        <button
          type="submit"
          className="min-h-12 shrink-0 cursor-pointer rounded-md border-[1.5px] border-ink bg-transparent px-4 font-mono text-xs tracking-[0.1em] text-ink uppercase"
        >
          {button}
        </button>
      </div>
    </form>
  );
}

/** A lighter list-style choice row, used for scenarios. */
export function ListOption({
  label,
  checked,
  onSelect,
}: {
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className="flex min-h-14 cursor-pointer items-center gap-3.5 border-b border-line bg-transparent px-1 py-2 text-left text-[17px] text-ink"
    >
      <Ring on={checked} />
      {label}
    </button>
  );
}

export function Tag({ kind }: { kind: "common" | "talk" }) {
  return (
    <span
      className={cx(
        "rounded-[3px] border px-[7px] py-1 font-mono text-[10px] leading-[1.3] tracking-[0.06em] uppercase",
        kind === "common" ? "border-common bg-common text-on-accent" : "border-ink bg-transparent text-ink",
      )}
    >
      {kind === "common" ? "Common ground" : "Worth talking about"}
    </span>
  );
}
