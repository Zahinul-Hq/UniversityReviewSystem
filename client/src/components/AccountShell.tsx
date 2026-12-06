import type { ReactNode } from "react";

export type StepItem = {
  num: string;
  title: string;
  meta: string;
  state: "pending" | "current" | "done";
};

type MobileStepProgressProps = {
  steps: readonly StepItem[];
  label: string;
  hint?: string;
  className?: string;
};

export function MobileStepProgress({
  steps,
  label,
  hint,
  className = "",
}: MobileStepProgressProps) {
  if (steps.length === 0) return null;

  const currentIdx = steps.findIndex((step) => step.state === "current");
  const activeIndex = currentIdx >= 0 ? currentIdx : steps.length - 1;
  const activeStep = steps[activeIndex];
  const stepText = `Step ${activeIndex + 1} of ${steps.length} · ${activeStep.title}`;

  return (
    <div
      className={`flex flex-col gap-2 sm:hidden ${className}`.trim()}
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={steps.length}
      aria-valuenow={activeIndex + 1}
      aria-valuetext={hint ? `${stepText} (${hint})` : stepText}
    >
      <div className="flex items-baseline justify-between gap-2 text-[13px] leading-[1.35]">
        <span className="min-w-0 font-semibold text-ink">{stepText}</span>
        {hint ? (
          <span className="shrink-0 text-[12px] text-muted">{hint}</span>
        ) : null}
      </div>
      <div className="flex w-full gap-1.5" aria-hidden="true">
        {steps.map((step) => {
          const segmentClass =
            step.state === "current"
              ? "bg-accent border border-[#1c6b43]/30"
              : step.state === "done"
                ? "bg-ink"
                : "bg-[var(--line)]";

          return (
            <span
              key={step.num}
              className={`h-1.5 flex-1 rounded-full transition-colors ${segmentClass}`}
            />
          );
        })}
      </div>
    </div>
  );
}

type AccountShellProps = {
  header: ReactNode;
  headingId: string;
  notice: string;
  title: string;
  lead: string;
  stepsLabel: string;
  steps: readonly StepItem[];
  mobileStepHint?: string;
  children: ReactNode;
};

export function AccountShell({
  header,
  headingId,
  notice,
  title,
  lead,
  stepsLabel,
  steps,
  mobileStepHint,
  children,
}: AccountShellProps) {
  return (
    <>
      {header}
      <main id="top">
        <section
          className="hero account-hero"
          data-enter=""
          aria-labelledby={headingId}
        >
          <div className="wrap">
            <div className="hero-text grid account-hero__grid items-start gap-y-8">
              <div className="hero-copy span-5 flex h-auto flex-col">
                <p className="hero-notice">{notice}</p>
                <h1 className="mt-4" id={headingId}>
                  {title}
                </h1>
                <p className="hero__lead mt-6 max-w-[40ch] text-muted">{lead}</p>
                <ol
                  className="onboarding-steps onboarding-steps--hide-mobile mt-8 flex flex-col max-lg:mt-6"
                  aria-label={stepsLabel}
                >
                  {steps.map((step, index) => {
                    const badgeClass =
                      step.state === "current"
                        ? "bg-accent text-accent-ink"
                        : step.state === "done"
                          ? "bg-ink text-bg"
                          : "bg-surface text-muted";

                    return (
                      <li
                        key={step.num}
                        className={`flex items-start gap-3 border-t border-[var(--line)] py-3 ${
                          index === steps.length - 1
                            ? "border-b"
                            : ""
                        }`}
                      >
                        <span className="flex w-[44px] shrink-0">
                          <span
                            className={`mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm px-1.5 text-[13px] font-medium ${badgeClass}`}
                          >
                            {step.num}
                          </span>
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-[16px] font-medium leading-[1.35] text-ink">
                            {step.title}
                          </span>
                          <span className="text-[14px] leading-[1.45] text-muted">
                            {step.meta}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div
                className="account-panel span-6 start-7 w-full self-start rounded-lg border border-[var(--line)] bg-bg p-[clamp(24px,3vw,40px)] max-sm:p-6"
                data-enter-media=""
              >
                <MobileStepProgress
                  steps={steps}
                  label={stepsLabel}
                  hint={mobileStepHint}
                  className="mb-5 border-b border-[var(--line)] pb-4"
                />
                {children}
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
