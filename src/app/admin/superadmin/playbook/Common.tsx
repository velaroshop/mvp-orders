import { Star } from "lucide-react";
import type { CategoryKey } from "@/lib/playbook/types";

export const CAT_COLOR: Record<CategoryKey, string> = { p: "#f0607f", s: "#2dc4b2", pr: "#f08a3c", o: "#a98beb", g: "#6c9bef" };
export const FORMAT_COLOR = "#f08a3c";
export const HOOK_COLOR = "#6c9bef";
export const LEVEL_COLOR = "#2dc4b2";

export const chip = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${active ? "border-transparent bg-ui-t1 text-ui-bg" : "border-ui-line bg-ui-surface text-ui-t2 hover:bg-ui-raised"}`;

export const linkChip = "rounded-full border border-ui-line bg-ui-raised px-3 py-1.5 text-[13px] text-ui-t1 hover:border-ui-t2";

export function PageHead({ title, accent, text }: { title: string; accent: string; text: string }) {
  return (
    <div>
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ui-t1">
        {title} <span className="text-ui-accent">{accent}</span>
      </h1>
      <p className="mt-1.5 max-w-[68ch] text-sm text-ui-t2">{text}</p>
    </div>
  );
}

export function Label({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <span className="block font-mono text-[11px] uppercase tracking-wider text-ui-t3" style={color ? { color } : undefined}>
      {children}
    </span>
  );
}

export function FavButton({ on, onClick, label = "Favorit" }: { on: boolean; onClick: () => void; label?: string }) {
  return (
    <button type="button" aria-label={label} aria-pressed={on} onClick={onClick} className={`p-1 ${on ? "text-amber-400" : "text-ui-t3 hover:text-ui-t2"}`}>
      <Star className="h-[18px] w-[18px]" fill={on ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

export function MiniCard({ tag, title, lines }: { tag?: string; title: string; lines: { text: string; strong?: boolean }[] }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] border border-ui-line bg-ui-surface p-3.5">
      {tag && <span className="font-mono text-[11px] uppercase text-ui-accent">{tag}</span>}
      <b className="text-[15.5px] text-ui-t1">{title}</b>
      {lines.map((l) => (
        <p key={l.text} className={`text-[13.5px] ${l.strong ? "text-ui-t1" : "text-ui-t2"}`}>{l.text}</p>
      ))}
    </div>
  );
}
