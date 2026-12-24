import { ReactNode } from "react";

/** Number card: small label, big value, optional note. `valueClassName` colors the value (e.g. text-ui-green-fg). */
export default function UiKpiTile({ label, value, note, valueClassName = "text-ui-t1" }: { label: string; value: ReactNode; note?: ReactNode; valueClassName?: string }) {
  return (
    <div className="rounded-[14px] border border-ui-line bg-ui-surface px-[18px] py-4">
      <div className="text-[12.5px] text-ui-t3">{label}</div>
      <div className={`text-[26px] font-bold leading-[1.15] tracking-tight tabular-nums ${valueClassName}`}>{value}</div>
      {note && <div className="mt-1 text-xs text-ui-t3">{note}</div>}
    </div>
  );
}
