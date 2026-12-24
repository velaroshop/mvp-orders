import { HTMLAttributes } from "react";

/** Surface card of the redesigned interface. Padding is up to the caller (className). */
export default function UiCard({ className = "", children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-[14px] border border-ui-line bg-ui-surface text-ui-t1 ${className}`} {...props}>
      {children}
    </div>
  );
}
