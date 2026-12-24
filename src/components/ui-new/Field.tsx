import { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useId, cloneElement, isValidElement } from "react";

/** Label + control + optional hint/error, wired together for screen readers. The control gets the generated id. */
export function UiField({ label, hint, error, className = "", htmlFor, children }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; className?: string; htmlFor?: string; children: ReactNode }) {
  const id = useId();
  // htmlFor: when the control is wrapped in another element, give its id here and put the same id on the control itself
  const control = !htmlFor && isValidElement<{ id?: string; "aria-describedby"?: string }>(children)
    ? cloneElement(children, { id: children.props.id ?? id, "aria-describedby": hint || error ? `${id}-d` : undefined })
    : children;
  const controlId = htmlFor ?? (isValidElement<{ id?: string }>(children) ? children.props.id ?? id : id);
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={controlId} className="mb-[5px] block text-[12.5px] font-semibold text-ui-t2">{label}</label>
      {control}
      {(hint || error) && <div id={`${id}-d`} className={`mt-[5px] text-xs leading-snug ${error ? "text-ui-red-fg" : "text-ui-t3"}`}>{error || hint}</div>}
    </div>
  );
}

const control = "w-full rounded-[10px] border border-ui-line2 bg-ui-surface px-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent disabled:cursor-not-allowed disabled:opacity-60";

export function UiSelect({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`h-[42px] ${control} ${className}`} {...props}>{children}</select>;
}

export function UiTextarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`min-h-[84px] resize-y py-2.5 leading-normal ${control} ${className}`} {...props} />;
}
