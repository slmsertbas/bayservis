import Link from "next/link";
import type { MouseEventHandler } from "react";

interface BayServisLogoProps {
  href?: string;
  compact?: boolean;
  subdued?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

export function BayServisMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span className="brand-mark__line" />
      <span className="brand-mark__dot" />
    </span>
  );
}

export function BayServisLogo({ href, compact = false, subdued = false, onClick }: BayServisLogoProps) {
  const content = (
    <span className={`brand-logo ${compact ? "brand-logo--compact" : ""} ${subdued ? "brand-logo--subdued" : ""}`}>
      <BayServisMark />
      {!compact && <span className="brand-logo__word"><strong>Bay</strong><em>Servis</em></span>}
    </span>
  );

  return href ? <Link className="brand-logo__link" href={href} aria-label="BayServis ana sayfa" onClick={onClick}>{content}</Link> : content;
}
