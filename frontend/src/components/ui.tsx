import type { ReactNode } from "react";
import { RANGES } from "../lib/api";
import type { Tone } from "../lib/fields";

export function Card({
  title,
  eyebrow,
  action,
  children,
  className = "",
}: {
  title?: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-border bg-card p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
            {title && <h2 className="text-2xl font-medium">{title}</h2>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

const TONE_TEXT: Record<Tone, string> = {
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
};
const TONE_BG: Record<Tone, string> = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  muted: "bg-muted-foreground",
};

export const toneText = (t: Tone) => TONE_TEXT[t];

export function Dot({ tone }: { tone: Tone }) {
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${TONE_BG[tone]}`} />;
}

export function StatusPill({ online }: { online: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-current px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider ${
        online ? "text-success" : "text-destructive"
      }`}
    >
      <span className="relative flex h-2 w-2">
        {online && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${online ? "bg-success" : "bg-destructive"}`} />
      </span>
      {online ? "Online" : "Offline"}
    </span>
  );
}

/** Large figure with unit, used for headline numbers. */
export function Figure({
  value,
  unit,
  className = "",
  tone,
}: {
  value: string;
  unit?: string;
  className?: string;
  tone?: Tone;
}) {
  return (
    <span className={`num font-serif font-medium tracking-tight ${tone ? toneText(tone) : ""} ${className}`}>
      {value}
      {unit && value !== "—" && (
        <span className="ml-1 font-sans text-[0.45em] font-medium text-muted-foreground">{unit}</span>
      )}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-lg border border-border bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1 text-sm transition-colors ${
            o.value === value
              ? "bg-card font-medium text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function RangeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Segmented label="Período" value={value} onChange={onChange} options={RANGES} />;
}

export function Notice({ tone = "muted", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div className={`rounded-lg border border-border bg-muted px-4 py-3 text-sm ${toneText(tone)}`}>
      {children}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} />;
}
