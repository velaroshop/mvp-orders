"use client";

/** Segmented control (presets, filters). Value-controlled; each option is a real button with aria-pressed. */
export default function UiSegmented<T extends string>({ options, value, onChange, label, fill = false }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; label: string; fill?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`gap-0.5 rounded-[10px] bg-ui-raised p-[3px] ${fill ? "flex w-full" : "inline-flex"}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`whitespace-nowrap rounded-lg ${fill ? "flex-1 px-1" : "px-3"} py-1.5 text-[13px] font-medium transition-colors ${o.value === value ? "bg-ui-surface font-semibold text-ui-t1 shadow-sm" : "text-ui-t2 hover:text-ui-t1"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
