import type { ReactNode } from "react";
import { Button as LensoButton } from "@lenso/ui";
import { ChevronRight } from "lucide-react";

export interface HeroProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  ctaHref?: string;
  onCtaClick?: () => void;
  secondaryAction?: ReactNode;
  footerNote?: ReactNode;
  compact?: boolean;
}

/**
 * Welcome and onboarding Hero section harmonized with Lenso UI surfaces.
 * Keeps the original Hero props contract while supporting interactive SPA actions.
 */
export function Hero({
  eyebrow = "Persönliches Training",
  title,
  subtitle,
  ctaLabel = "Jetzt starten",
  ctaHref = "#",
  onCtaClick,
  secondaryAction,
  footerNote,
  compact = false,
}: HeroProps) {
  return (
    <section
      id="hero"
      className={`relative mx-auto flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-5 text-center md:px-10 bg-[linear-gradient(180deg,#f5f5f7_0%,#efeff4_62%,#e4e6ee_100%)] dark:bg-[linear-gradient(180deg,#08090c_0%,#0d0f14_62%,#161b24_100%)] ${
        compact ? "py-10" : "py-16"
      }`}
    >
      {/* Subtle architectural coordinate grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-50 bg-[linear-gradient(to_right,rgba(15,23,42,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.05)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:5.5rem_5.5rem] [mask-image:radial-gradient(ellipse_75%_55%_at_50%_20%,#000_55%,transparent_100%)]"
      />

      {/* Restrained horizon arc */}
      <div
        aria-hidden="true"
        className="animate-fade-up pointer-events-none absolute left-1/2 top-[calc(100%-70px)] h-[460px] w-[820px] -translate-x-1/2 rounded-[100%] opacity-0 md:top-[calc(100%-120px)] md:h-[620px] md:w-[138%] bg-[radial-gradient(closest-side,#ffffff_78%,rgba(15,23,42,0.06)_100%)] dark:bg-[radial-gradient(closest-side,#090a0d_78%,rgba(91,157,255,0.16)_100%)] border-t border-black/8 dark:border-white/10"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center">
        {eyebrow && (
          <div className="mb-4 text-xs font-medium tracking-wide text-[var(--form-ink-secondary)]">
            {eyebrow}
          </div>
        )}

        <h1
          className={`animate-fade-in max-w-3xl text-balance bg-gradient-to-br from-[#0e1015] via-[#1b1f27] to-[#5a6372] dark:from-[#ffffff] dark:via-[#eceef2] dark:to-[#8b93a5] bg-clip-text font-semibold leading-[1.03] tracking-[-0.04em] text-transparent opacity-0 ${
            compact
              ? "text-[clamp(2.1rem,5vw,3.6rem)]"
              : "text-[clamp(2.5rem,7vw,5.5rem)]"
          }`}
        >
          {title}
        </h1>

        <p
          className={`animate-fade-in max-w-xl text-balance text-base leading-relaxed text-[var(--form-ink-secondary)] opacity-0 md:text-lg [animation-delay:80ms] ${
            compact ? "mt-3.5" : "mt-6"
          }`}
        >
          {subtitle}
        </p>

        {(ctaLabel || secondaryAction) && (
          <div
            className={`animate-fade-in flex w-full max-w-md flex-col items-center justify-center gap-3 opacity-0 sm:flex-row [animation-delay:140ms] ${
              compact ? "mt-6" : "mt-9"
            }`}
          >
            {ctaLabel &&
              (onCtaClick ? (
                <LensoButton
                  type="button"
                  variant="prominent"
                  size="lg"
                  onClick={onCtaClick}
                >
                  <span>{ctaLabel}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </LensoButton>
              ) : (
                <LensoButton
                  variant="prominent"
                  size="lg"
                  render={<a href={ctaHref} />}
                >
                  <span>{ctaLabel}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </LensoButton>
              ))}
            {secondaryAction}
          </div>
        )}

        {footerNote && (
          <div
            className={`animate-fade-in w-full opacity-0 [animation-delay:220ms] ${
              compact ? "mt-6" : "mt-10"
            }`}
          >
            {footerNote}
          </div>
        )}
      </div>
    </section>
  );
}
