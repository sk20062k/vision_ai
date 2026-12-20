/** Small shared components in the shadcn style: Tailwind classes over native elements and Radix. */
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { AlertTriangle, ChevronDown, Info, Loader2, X } from "lucide-react";
import {
  forwardRef, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/utils/cn";

export const buttonStyles = {
  primary: "bg-primary text-white hover:bg-primary/90 active:bg-primary/80",
  secondary: "bg-raised text-text border border-line hover:border-muted/40 hover:bg-raised/80 active:bg-raised",
  ghost: "text-muted hover:text-text hover:bg-raised active:bg-raised/70",
  danger: "bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25",
  success: "bg-success/15 text-success border border-success/40 hover:bg-success/25",
};
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof buttonStyles;
  size?: "sm" | "md" | "lg";
  busy?: boolean;
};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", busy, className, children, disabled, type = "button", ...props }, ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || busy}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors duration-150",
        "disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-7 px-2.5 text-xs" : size === "lg" ? "h-10 px-4 text-base" : "h-8 px-3 text-sm",
        buttonStyles[variant],
        className,
      )}
      {...props}
    >
      {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

const field =
  "w-full rounded-md border border-line bg-raised/60 px-2.5 text-text transition-colors duration-150 " +
  "hover:border-muted/40 focus:border-primary disabled:opacity-50 placeholder:text-muted/60";
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props }, ref,
) {
  return <input ref={ref} className={cn(field, "h-9 text-sm", className)} {...props} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(field, "py-2 text-sm", className)} {...props} />;
  },
);
export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cn("relative block", className)}>
      <select
        {...props}
        className={cn(field, "h-9 cursor-pointer appearance-none pr-7 text-sm [&:disabled]:cursor-not-allowed")}
      >
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
    </span>
  );
}
export function Field({ label, children, hint, className }: { label: string; children: (id: string) => ReactNode; hint?: string; className?: string }) {
  const id = useId();
  return (
    <div className={cn("space-y-1", className)}>
      <label htmlFor={id} className="block text-xs font-medium text-muted">{label}</label>
      {children(id)}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

const tones = {
  neutral: "border-line bg-raised/50 text-muted",
  info: "border-primary/40 bg-primary/10 text-primary",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-danger/30 bg-danger/10 text-danger",
};
export type Tone = keyof typeof tones;
export function Badge({ tone = "neutral", icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-px text-xs font-medium leading-4", tones[tone])}>
      {icon}
      {children}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-[var(--radius-card)] border border-line bg-card", className)}>{children}</section>;
}

/** A compact one-line notice with the full text behind a "Why" disclosure. */
export function Banner({ tone = "warning", summary, children }: {
  tone?: "warning" | "info" | "danger"; summary?: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const Icon = tone === "info" ? Info : AlertTriangle;
  const style = { warning: "border-warning/25 bg-warning/[0.07] text-warning", info: "border-primary/25 bg-primary/[0.07] text-primary",
    danger: "border-danger/25 bg-danger/[0.07] text-danger" }[tone];
  return (
    <div role="status" className={cn("rounded-md border text-xs", style)}>
      <div className="flex items-center gap-2 px-3 py-1.5">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1 truncate font-medium">{summary ?? children}</p>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
          className="shrink-0 cursor-pointer rounded px-1 font-medium underline-offset-2 hover:underline">
          {open ? "Hide" : "Why"}
        </button>
      </div>
      {open && <div className="border-t border-current/20 px-3 py-2 text-muted">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1>{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn("animate-pulse rounded-md bg-raised", className)} />
);
export const Loading = ({ rows = 3, className }: { rows?: number; className?: string }) => (
  <div className={cn("space-y-2", className)} aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12" />)}
  </div>
);
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-line px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 flex max-w-md flex-col items-center gap-3 text-sm text-muted">{children}</div>}
    </div>
  );
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <Banner tone="danger" summary={error instanceof Error ? error.message : "Something went wrong."}>
      {error instanceof Error ? error.message : "Something went wrong."}
      {retry && <Button size="sm" variant="secondary" className="mt-2" onClick={retry}>Try again</Button>}
    </Banner>
  );
}

export function Modal({ open, onClose, title, description, children, wide }: {
  open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/70" />
        <DialogPrimitive.Content
          className={cn("fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2",
            "overflow-auto rounded-[var(--radius-card)] border border-line bg-card p-4 shadow-2xl", wide ? "max-w-3xl" : "max-w-md")}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <DialogPrimitive.Title className="text-base font-semibold">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className={description ? "mt-0.5 text-sm text-muted" : "sr-only"}>
                {description ?? title}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="sm" aria-label="Close"><X className="size-4" /></Button>
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** A confirmation that spells out the consequence; `typeToConfirm` guards the irreversible ones. */
export function Confirm({ open, onClose, title, children, confirmLabel, onConfirm, busy, error, typeToConfirm, danger = true }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void;
  busy?: boolean; error?: Error | null; typeToConfirm?: string; danger?: boolean;
}) {
  const [typed, setTyped] = useState("");
  const close = () => { setTyped(""); onClose(); };
  return (
    <Modal open={open} onClose={close} title={title}>
      <div className="space-y-3">
        <div className="text-sm text-muted">{children}</div>
        {typeToConfirm && (
          <Field label={`Type “${typeToConfirm}” to confirm`}>
            {(id) => <Input id={id} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />}
          </Field>
        )}
        {error && <ErrorState error={error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={close}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} busy={busy} onClick={onConfirm}
            disabled={Boolean(typeToConfirm) && typed !== typeToConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function Tabs({ tabs, value, onChange }: {
  tabs: { value: string; label: string; content: ReactNode }[]; value: string; onChange: (value: string) => void;
}) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={onChange}>
      <TabsPrimitive.List className="-mx-1 flex gap-0.5 overflow-x-auto border-b border-line">
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger key={tab.value} value={tab.value}
            className="cursor-pointer whitespace-nowrap rounded-t-md border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted transition-colors duration-150 hover:text-text data-[state=active]:border-primary data-[state=active]:bg-primary/[0.07] data-[state=active]:text-text">
            {tab.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {tabs.map((tab) => (
        <TabsPrimitive.Content key={tab.value} value={tab.value} className="pt-3">{tab.content}</TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}

export function Pager({ offset, limit, total, onChange }: { offset: number; limit: number; total: number; onChange: (o: number) => void }) {
  if (total <= limit && offset === 0) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-xs tabular-nums text-muted">
      <span>{Math.min(offset + 1, total)}–{Math.min(offset + limit, total)} of {total}</span>
      <Button size="sm" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>Previous</Button>
      <Button size="sm" disabled={offset + limit >= total} onClick={() => onChange(offset + limit)}>Next</Button>
    </div>
  );
}
