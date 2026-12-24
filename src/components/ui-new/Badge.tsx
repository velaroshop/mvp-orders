import { ReactNode } from "react";

export type UiTone = "purple" | "blue" | "green" | "cyan" | "orange" | "red" | "gray" | "amber" | "accent";

const tones: Record<UiTone, string> = {
  purple: "bg-ui-purple-bg text-ui-purple-fg",
  blue: "bg-ui-blue-bg text-ui-blue-fg",
  green: "bg-ui-green-bg text-ui-green-fg",
  cyan: "bg-ui-cyan-bg text-ui-cyan-fg",
  orange: "bg-ui-orange-bg text-ui-orange-fg",
  red: "bg-ui-red-bg text-ui-red-fg",
  gray: "bg-ui-gray-bg text-ui-gray-fg",
  amber: "bg-ui-amber-bg text-ui-amber-fg",
  accent: "bg-ui-accent-bg text-ui-accent-fg",
};

/** Soft colored pill (statuses, plans, counts). `dot` adds the small status dot. */
export default function UiBadge({ tone = "gray", dot = false, children, className = "" }: { tone?: UiTone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-[9px] text-xs font-semibold ${tones[tone]} ${className}`}>
      {dot && <i className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}
