import { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "success" | "danger" | "soft-danger" | "ghost";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-ui-accent text-white hover:bg-ui-accent-h",
  secondary: "bg-ui-raised text-ui-t1 hover:bg-ui-line",
  success: "bg-ui-ok text-white hover:bg-ui-ok-h",
  danger: "bg-ui-danger text-white hover:bg-ui-danger-h",
  "soft-danger": "bg-ui-red-bg text-ui-red-fg hover:brightness-95",
  ghost: "bg-transparent text-ui-t2 hover:bg-ui-raised hover:text-ui-t1",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[12.5px]",
  md: "h-9 px-3.5 text-[13px]",
  lg: "h-11 px-5 text-sm",
};

export interface UiButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

/** Button of the redesigned interface. Use inside data-ui="new". */
export default function UiButton({ variant = "secondary", size = "md", loading = false, disabled, className = "", children, type = "button", ...props }: UiButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
      {children}
    </button>
  );
}
