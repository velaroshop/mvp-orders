import { InputHTMLAttributes } from "react";

/** Text input. `invalid` turns the border red; pair it with an error message under the field. */
export default function UiInput({ invalid = false, className = "", ...props }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={`h-[42px] w-full min-w-0 max-w-full rounded-[10px] border bg-ui-surface px-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent disabled:cursor-not-allowed disabled:opacity-60 ${invalid ? "border-ui-red-fg" : "border-ui-line2"} ${className}`}
      {...props}
    />
  );
}
