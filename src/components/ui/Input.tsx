import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  /** Leading adornment inside the field (e.g. search icon) */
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
              "h-11 w-full rounded-[var(--radius-md)] border bg-white text-sm text-ink",
              "placeholder:text-ink-subtle",
              "focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20",
              "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-ink-subtle",
              startAdornment ? "pr-3 pl-9" : "px-3",
              error ? "border-danger" : "border-line",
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
