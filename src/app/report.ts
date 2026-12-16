/** Figures, on-device storage for a day's cash count. */

export const NOTES = [500, 200, 100, 50, 20, 10] as const;

export const CASH_FIELDS = [
  { key: "opening", label: "Opening cash" },
  { key: "counter", label: "Counter cash" },
  { key: "expense", label: "Expense" },
] as const;

export type Values = Record<string, string>;
/** Saved reports, keyed by date (yyyy-mm-dd). */
export type Reports = Record<string, Values>;
/** What is on screen. `touched` is false while it only holds carried cash. */
export type Draft = { date: string; values: Values; touched: boolean };

const DRAFT_KEY = "drcafe.draft";
const REPORTS_KEY = "drcafe.reports";

/** Whole rupees show no decimals; anything with paise shows both digits. */
export const money = {
  format: (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value),
};

export const showDate = (date: string) => date.split("-").reverse().join("/");

export const signedMoney = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "-" : ""}${money.format(Math.abs(value))}`;

/** "Extra: +₹299", "Short: -₹299" or "Tallied: ₹0". */
export const resultLine = (difference: number) =>
  `${difference > 0 ? "Extra" : difference < 0 ? "Short" : "Tallied"}: ${signedMoney(difference)}`;

/** The cafe closes at 2 am, so a day runs until this hour the next morning. */
export const DAY_STARTS_AT = 6;

/** The business day in progress, as yyyy-mm-dd. */
export function today(now = new Date()) {
  const shifted = now.getTime() - DAY_STARTS_AT * 3600000;
  const local = new Date(shifted - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function summarize(values: Values) {
  const num = (key: string) => Number(values[key]) || 0;
  // Work in paise so decimal amounts don't leave floating point leftovers.
  const paise = (key: string) => Math.round(num(key) * 100);
  const noteTotal = NOTES.reduce((sum, n) => sum + n * num(`note${n}`), 0);
  const noteCount = NOTES.reduce((sum, n) => sum + num(`note${n}`), 0);
  const expected =
    (paise("opening") + paise("counter") - paise("expense")) / 100;
  return {
    num,
    noteTotal,
    noteCount,
    expected,
    difference: (noteTotal * 100 - Math.round(expected * 100)) / 100,
    online: (paise("upi") + paise("card")) / 100,
    totalSale:
      (paise("counter") + paise("upi") + paise("card") + paise("other")) / 100,
  };
}

/** The cash counted on the latest saved day before `date` opens that day. */
export function carriedValues(reports: Reports, date: string): Values {
  const previous = Object.keys(reports)
    .filter((d) => d < date)
    .sort()
    .pop();
  const closing = previous ? summarize(reports[previous]).noteTotal : 0;
  return closing > 0 ? { opening: String(closing) } : {};
}

export const sameValues = (a: Values, b: Values) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every(
    (key) => (Number(a[key]) || 0) === (Number(b[key]) || 0)
  );

/** Restores unfinished work; otherwise starts a fresh day. */
export function startingDraft(
  saved: Draft | null,
  reports: Reports,
  date: string
): Draft {
  if (saved?.touched) {
    const report = reports[saved.date];
    const finished =
      saved.date < date && report && sameValues(report, saved.values);
    if (!finished) return saved;
  }
  return { date, values: carriedValues(reports, date), touched: false };
}

// Storage can be blocked or full; the calculator still works without it.
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

function write(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export const readDraft = () => {
  const draft = read<Draft>(DRAFT_KEY);
  return draft?.date && draft.values ? draft : null;
};
export const writeDraft = (draft: Draft) => write(DRAFT_KEY, draft);
export const readReports = () => read<Reports>(REPORTS_KEY) ?? {};
export const writeReports = (reports: Reports) => write(REPORTS_KEY, reports);
