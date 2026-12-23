export const dashboardPageClass = "mx-auto w-full max-w-[74rem]";

export const dashboardPageCopyClass = "text-sm text-[#85859d]";

export const dashboardCardClass =
  "rounded-xl border border-[#e8e8ee] bg-white";

export const dashboardIconButtonClass =
  "relative grid h-9 w-9 cursor-pointer place-items-center text-[#8b8ba3] transition hover:text-accent-hover";

export const dashboardButtonBaseClass =
  "inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold leading-tight no-underline transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55";

/** The buttons on a page's top row: one main action, the rest secondary. */
export const dashboardPrimaryButtonClass = `${dashboardButtonBaseClass} bg-accent text-dark hover:bg-accent-hover`;

export const dashboardSecondaryButtonClass = `${dashboardButtonBaseClass} border border-border bg-white text-foreground hover:bg-[#fafafd]`;
