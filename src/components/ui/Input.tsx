import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  startAdornment?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    { className, label, hint, error, id, startAdornment, ...props },
    ref,
  ) => {
    const inputId = id ?? props.name;

    return (
      <div className="flex w-full flex-col gap-1.5 text-left">
        {label ? (
          <label htmlFor={inputId} className="text-sm font-medium text-ink">
            {label}
          </label>
        ) : null}
        <div className="relative">
          {startAdornment ? (
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-subtle [&_svg]:size-4">
              {startAdornment}
            </span>
          ) : null}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              "h-11 w-full rounded-[var(--radius-sm)] border border-transparent bg-surface-sunken px-3 text-sm text-ink",
              "placeholder:text-ink-subtle",
              "focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-500/25",
              "disabled:cursor-not-allowed disabled:opacity-60",
              startAdornment ? "pr-3 pl-9" : "px-3",
              error &&
                "border-danger bg-danger-soft/40 focus:border-danger focus:ring-danger/20",
              className,
            )}
            {...props}
          />
        </div>
        {error ? (
          <span className="text-xs text-danger" role="alert">
            {error}
          </span>
        ) : hint ? (
          <span className="text-xs text-ink-muted">{hint}</span>
        ) : null}
      </div>
    );
  },
);

Input.displayName = "Input";
