"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronRight, Inbox } from "lucide-react";
import { useDemo } from "@/state/demo-provider";
import { operationalStatusTone, paymentStatusTone, type OperationalStatus, type PaymentStatus } from "@/lib/domain";

type ButtonTone = "primary" | "secondary" | "quiet" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: ButtonTone;
  compact?: boolean;
  children: ReactNode;
}

export function Button({ tone = "primary", compact = false, className = "", children, ...props }: ButtonProps) {
  return <button type="button" className={`button button--${tone} ${compact ? "button--compact" : ""} ${className}`.trim()} {...props}>{children}</button>;
}

export function StatusBadge({ status, type = "operational" }: { status: OperationalStatus | PaymentStatus; type?: "operational" | "payment" }) {
  const tone = type === "operational"
    ? operationalStatusTone[status as OperationalStatus]
    : paymentStatusTone[status as PaymentStatus];
  return <span className={`status-badge status-badge--${tone}`}>{status}</span>;
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="page-heading__action">{action}</div>}
    </div>
  );
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="empty-state">
      <Inbox size={22} aria-hidden="true" />
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
    </div>
  );
}

export function Field({ label, hint, error, errorId, children }: { label: string; hint?: string; error?: string; errorId?: string; children: ReactNode }) {
  return <label className={`field ${error ? "field--error" : ""}`}><span className="field__label">{label}</span>{children}{hint && <span className="field__hint">{hint}</span>}{error && <span id={errorId} className="field__error" role="alert">{error}</span>}</label>;
}

export function UnavailableButton({ children, message = "Bu işlem MVP kapsamı dışında." }: { children: ReactNode; message?: string }) {
  const { notify } = useDemo();
  return <Button tone="secondary" onClick={() => notify(message, "info")}>{children}<ChevronRight size={16} aria-hidden="true" /></Button>;
}
