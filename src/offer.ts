/**
 * Plan and trial rules as pure functions (no imports), checked by `npm test`.
 * The store objects come from RevenueCat; these only look at plain fields,
 * so prices and trial lengths always come from StoreKit.
 *
 * Engine copy (Signature Maker 1.0.2, from Migraine Log, Image to Text,
 * Pumping and Odo 1.0.6): three rows, yearly ($rc_annual), weekly
 * ($rc_weekly, with the free trial) and lifetime ($rc_lifetime, a one-time
 * non-consumable). 1.0.1: the order is the newest apps' (Attendance Tracker,
 * Inventory Tracker), Yearly first and preselected on both paywalls, then
 * Weekly, then Lifetime. Yearly is the lead plan: the first launch trial
 * screens and the headline's trial wording follow it, so they never offer a
 * trial the preselected plan does not have. trialLength, trialLabelFrom,
 * trialReminderAt and yearlySavingPct are unchanged.
 */

export interface IntroLike {
  price: number;
  periodNumberOfUnits: number;
  /** 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' */
  periodUnit: string;
}

/** "3 days" for a free trial, or null when the intro offer is not free. */
export function trialLength(intro: IntroLike | null | undefined): string | null {
  if (!intro || intro.price !== 0 || !(intro.periodNumberOfUnits > 0)) return null;
  const n = intro.periodNumberOfUnits;
  const unit = intro.periodUnit.toLowerCase();
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** "3 days free", only when the trial exists and this Apple ID can still get it. */
export function trialLabelFrom(intro: IntroLike | null | undefined, eligible: boolean): string | null {
  const len = eligible ? trialLength(intro) : null;
  return len ? `${len} free` : null;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * When the "trial ends tomorrow" reminder fires: a day before the trial
 * ends. Sandbox trials last minutes, so when that is under an hour away
 * (or the end is unknown), 2 days from now instead; the foreground check
 * cancels it once the trial is over.
 */
export function trialReminderAt(expiresMs: number | null, now: number): number {
  const at = expiresMs != null ? expiresMs - DAY : now + 2 * DAY;
  return at < now + HOUR ? now + 2 * DAY : at;
}

export type PlanType = 'WEEKLY' | 'ANNUAL' | 'LIFETIME';

/** RevenueCat's packageType for the three packages; anything else is not shown. */
export function planTypeOf(packageType: string): PlanType | null {
  return packageType === 'WEEKLY' || packageType === 'ANNUAL' || packageType === 'LIFETIME' ? packageType : null;
}

/**
 * The plans shown, in order: yearly first, then weekly, then lifetime, on
 * the onboarding paywall and in the app alike (1.0.1; 1.0.0 had weekly
 * first). On Attendance Tracker, Yearly first took payers from about 1 in
 * 59 downloads to about 1 in 14.
 */
export function planOrder(_onboarding: boolean): PlanType[] {
  return ['ANNUAL', 'WEEKLY', 'LIFETIME'];
}

/**
 * The lead plan: the first subscription in the order that the store
 * returned (Yearly, or Weekly when the offering has no Yearly). The first
 * launch trial and reminder screens and the upgrade screen's headline speak
 * of its trial only, so they never promise a trial the preselected plan
 * does not have.
 */
export function leadPlan(available: string[]): PlanType | null {
  for (const t of planOrder(true)) if (t !== 'LIFETIME' && available.includes(t)) return t;
  return null;
}

/** The preselected plan among those the store returned: the first in the order, Yearly. */
export function preselect(available: string[], onboarding: boolean): PlanType | null {
  for (const t of planOrder(onboarding)) if (available.includes(t)) return t;
  return null;
}

/** The row title for a plan. */
export function planTitle(t: PlanType): string {
  return t === 'WEEKLY' ? 'Weekly' : t === 'ANNUAL' ? 'Yearly' : 'Lifetime, pay once';
}

/** Whole percent saved by paying yearly instead of 52 weeks, or null when it is not a saving. */
export function yearlySavingPct(weeklyPrice: number, yearlyPrice: number): number | null {
  if (!(weeklyPrice > 0) || !(yearlyPrice > 0)) return null;
  const pct = Math.floor((1 - yearlyPrice / (weeklyPrice * 52)) * 100);
  return pct > 0 ? pct : null;
}

/** The tag on the Yearly row: "Save 92%" against 52 weeks of Weekly, or "Best value" when that cannot be worked out. Shown in capitals. */
export function yearlyTag(weeklyPrice: number | null | undefined, yearlyPrice: number | null | undefined): string {
  const pct = weeklyPrice != null && yearlyPrice != null ? yearlySavingPct(weeklyPrice, yearlyPrice) : null;
  return pct ? `Save ${pct}%` : 'Best value';
}

/**
 * The always-visible 3.1.2(c) disclosure, from the prices StoreKit returned.
 * `trial` (weekly) and `yearlyTrial` are "3 days free" or null.
 */
export function disclosureText(p: { weekly?: string | null; yearly?: string | null; lifetime?: string | null; trial?: string | null; yearlyTrial?: string | null }): string {
  const parts: string[] = [];
  const trial = (t?: string | null) => (t ? `; it starts with ${t} and you are not charged until the trial ends` : '');
  if (p.yearly) parts.push(`Yearly ${p.yearly}/year is an auto-renewing subscription billed once a year until cancelled${trial(p.yearlyTrial)}.`);
  if (p.weekly) parts.push(`Weekly ${p.weekly}/week is an auto-renewing subscription billed once a week until cancelled${trial(p.trial)}.`);
  if (p.lifetime) parts.push(`Lifetime ${p.lifetime} is a one-time purchase, not a subscription.`);
  const head = parts.length > 0 ? parts.join(' ') : 'Pro is offered as a weekly or yearly auto-renewing subscription, or a one-time lifetime purchase.';
  return `${head} Payment is charged to your Apple ID. Cancel a subscription anytime in your Apple ID settings at least 24 hours before the period ends.`;
}
