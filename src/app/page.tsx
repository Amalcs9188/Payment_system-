"use client";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import {
  CASH_FIELDS,
  NOTES,
  carriedValues,
  money,
  readDraft,
  readReports,
  sameValues,
  showDate,
  resultLine,
  startingDraft,
  summarize,
  today,
  writeDraft,
  writeReports,
  type Draft,
  type Reports,
  type Values,
} from "./report";
import { shareBill } from "./bill";
import Settings from "./Settings";
import Calendar, { isoDay } from "./Calendar";
import DateDialog from "./DateDialog";
import { useCloud } from "./useCloud";

const datePart = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
const weekday = (day: string) => datePart(day, { weekday: "short" });
const monthName = (day: string) => datePart(day, { month: "short" });

const PAYMENT_FIELDS = [
  { key: "upi", label: "UPI" },
  { key: "card", label: "Card" },
  { key: "other", label: "Other" },
] as const;

/** Pressing Enter moves to the next box, like keying in on a calculator. */
function focusNext(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter") return;
  event.preventDefault();
  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>("input[data-entry]")
  );
  inputs[inputs.indexOf(event.currentTarget) + 1]?.focus();
}

export default function CalculatorPage() {
  const [draft, setDraft] = useState<Draft>({
    date: "",
    values: {},
    touched: false,
  });
  const [reports, setReports] = useState<Reports>({});
  const [notice, setNotice] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { date, values, touched } = draft;

  // Reports arriving from the database also refresh the carried opening cash.
  const receiveReports = useCallback((next: Reports) => {
    setReports(next);
    setDraft((d) =>
      d.touched ? d : { ...d, values: carriedValues(next, d.date) }
    );
  }, []);
  const cloud = useCloud(receiveReports);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // Storage exists only in the browser, so load after the first render.
  useEffect(() => {
    const saved = readReports();
    setReports(saved);
    setDraft(startingDraft(readDraft(), saved, today()));
  }, []);

  // Keep what is on screen through a refresh or a closed tab.
  useEffect(() => {
    if (draft.date) writeDraft(draft);
  }, [draft]);

  const edit = (change: (v: Values) => Values) => {
    setNotice("");
    setDraft((d) => ({ ...d, values: change(d.values), touched: true }));
  };

  const update = (key: string, raw: string, decimals: boolean) => {
    const pattern = decimals ? /^\d*\.?\d{0,2}$/ : /^\d*$/;
    const next = raw.replace(/,/g, "");
    if (pattern.test(next)) edit((v) => ({ ...v, [key]: next }));
  };

  const {
    num,
    noteTotal,
    noteCount,
    expected,
    difference,
    online,
    totalSale,
  } = summarize(values);

  // Only cash entries say anything about the drawer; UPI, card and cash
  // carried over from the last day do not.
  const started =
    touched &&
    [
      ...CASH_FIELDS.map((f) => f.key),
      ...NOTES.map((n) => `note${n}`),
    ].some((key) => (values[key] ?? "") !== "");
  const status = !started
    ? "idle"
    : difference < 0
      ? "short"
      : difference > 0
        ? "excess"
        : "tallied";
  const verdict = {
    idle: "Enter your cash to check the drawer",
    short: "Drawer is short",
    excess: "Drawer has extra",
    tallied: "Drawer is tallied",
  }[status];

  // How full the drawer is compared with what it should hold.
  const filled =
    expected > 0 ? Math.min(100, (noteTotal / expected) * 100) : 0;
  const mix = [
    { key: "counter", label: "Counter" },
    { key: "upi", label: "UPI" },
    { key: "card", label: "Card" },
    { key: "other", label: "Other" },
  ].map((m) => ({ ...m, value: num(m.key) }));

  const amountFields = (
    fields: readonly { key: string; label: string }[]
  ) => (
    <div className="fields">
      {fields.map(({ key, label }) => (
        <label key={key} className="field">
          <span>{label}</span>
          <span className="money-input">
            <span aria-hidden>₹</span>
            <input
              data-entry
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={values[key] ?? ""}
              onChange={(e) => update(key, e.target.value, true)}
              onKeyDown={focusNext}
            />
          </span>
        </label>
      ))}
    </div>
  );

  const changeDate = (next: string) => {
    if (!next) return;
    setNotice("");
    setDraft((d) => ({
      ...d,
      date: next,
      values: d.touched ? d.values : carriedValues(reports, next),
    }));
  };

  const clearAll = () => {
    setNotice("");
    setDraft({ date, values: carriedValues(reports, date), touched: false });
  };

  const storeReports = (next: Reports, message: string) => {
    if (!writeReports(next)) {
      setNotice("Could not save. This browser is blocking storage.");
      return false;
    }
    setReports(next);
    setNotice(message);
    return true;
  };

  const saveReport = () => {
    if (!started) {
      setNotice("Enter your cash before saving.");
      return;
    }
    const old = reports[date];
    if (
      old &&
      !sameValues(old, values) &&
      !window.confirm(`Replace the saved report for ${showDate(date)}?`)
    )
      return;
    const stored = storeReports(
      { ...reports, [date]: values },
      `Saved ${showDate(date)}. Closing cash ${money.format(noteTotal)}.`
    );
    if (stored) cloud.queue(date, "save");
  };

  const openReport = (day: string) => {
    const unsaved =
      touched && !(reports[date] && sameValues(reports[date], values));
    if (
      unsaved &&
      !window.confirm("The count on screen is not saved. Replace it?")
    )
      return;
    setDraft({ date: day, values: reports[day], touched: true });
    setNotice(`Opened ${showDate(day)}.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteReport = (day: string) => {
    if (!window.confirm(`Delete the saved report for ${showDate(day)}?`)) return;
    const next = { ...reports };
    delete next[day];
    if (storeReports(next, `Deleted ${showDate(day)}.`)) {
      cloud.queue(day, "delete");
    }
  };

  // The owner picks who receives it in the share sheet.
  const sendWhatsApp = () => {
    if (!started) {
      setNotice("Enter your cash before sharing.");
      return;
    }
    shareBill(date, values).then(setNotice);
  };

  const saved = Object.keys(reports).sort().reverse();
  // Dates are yyyy-mm-dd, so comparing the text compares the days.
  const history = saved.filter(
    (day) => (!from || day >= from) && (!to || day <= to)
  );
  const carried = !touched && num("opening") > 0;
  const marks = Object.fromEntries(
    saved.map((day) => [
      day,
      summarize(reports[day]).difference < 0 ? "short" : "good",
    ])
  ) as Record<string, "good" | "short">;

  const showRange = (start: string, end: string) => {
    setFrom(start);
    setTo(end);
  };
  // First tap picks one day; a second tap stretches it into a range.
  const pickRange = (day: string) => {
    if (!from || from !== to) showRange(day, day);
    else if (day < from) showRange(day, to);
    else showRange(from, day);
  };
  const lastWeek = () => {
    const [y, m, d] = today().split("-").map(Number);
    showRange(isoDay(y, m - 1, d - 6), today());
  };
  const thisMonth = () => {
    const [y, m] = today().split("-").map(Number);
    showRange(isoDay(y, m - 1, 1), isoDay(y, m, 0));
  };
  const rangeLabel = !from
    ? "All dates"
    : from === to
      ? showDate(from)
      : `${showDate(from)} to ${showDate(to)}`;

  const step = (key: string, delta: number) =>
    edit((v) => {
      const next = Math.max(0, (Number(v[key]) || 0) + delta);
      return { ...v, [key]: next ? String(next) : "" };
    });

  return (
    <main className="page">
      <header className={`hero ${status}`} id="summary">
        <div className="topbar">
          <h1>
            DR Cafe <span>Daily cash calculator</span>
          </h1>
          <div className="actions">
            <DateDialog
              label={date ? `${weekday(date)} ${showDate(date)}` : "Date"}
              title="Report date"
            >
              {(close) => (
                <Calendar
                  from={date}
                  to={date}
                  today={today()}
                  marks={marks}
                  onPick={(day) => {
                    changeDate(day);
                    close();
                  }}
                />
              )}
            </DateDialog>
            <button type="button" onClick={saveReport}>
              Save
            </button>
            <button type="button" onClick={() => window.print()}>
              Print
            </button>
            <button type="button" onClick={sendWhatsApp}>
              Share bill
            </button>
            <button type="button" onClick={clearAll}>
              Clear all
            </button>
            {cloud.enabled && (
              <button type="button" onClick={openSettings}>
                Settings
              </button>
            )}
          </div>
        </div>

        <p className="notice" role="status">
          {notice ||
            (carried ? "Opening cash carried from the last saved day." : "")}
        </p>

        <div className="scoreboard">
          <div className="verdict" aria-live="polite">
            <p>{verdict}</p>
            <strong>{money.format(Math.abs(difference))}</strong>
          </div>
          <dl className="stats">
            <div>
              <dt>Expected cash</dt>
              <dd>{money.format(expected)}</dd>
            </div>
            <div>
              <dt>Online (UPI + card)</dt>
              <dd>{money.format(online)}</dd>
            </div>
            <div>
              <dt>Total sale</dt>
              <dd>{money.format(totalSale)}</dd>
            </div>
          </dl>
        </div>

        <div
          className="meter"
          role="img"
          aria-label={`Counted ${money.format(noteTotal)} of ${money.format(expected)} expected`}>
          <span style={{ width: `${filled}%` }} />
        </div>
        <p className="meter-note">
          {money.format(noteTotal)} counted of {money.format(expected)}{" "}
          expected (opening + counter − expense)
        </p>
      </header>

      <div className="panels">
        <section className="panel">
          <h2>Cash details</h2>
          {amountFields(CASH_FIELDS)}
        </section>
        <section className="panel">
          <h2>Payment methods</h2>
          {amountFields(PAYMENT_FIELDS)}
        </section>
        <section className="panel mix">
          <h2>Where the sales came from</h2>
          <div className="bar" aria-hidden>
            {mix.map((m) => (
              <span
                key={m.key}
                className={`mix-${m.key}`}
                style={{ flexGrow: m.value }}
              />
            ))}
          </div>
          <ul>
            {mix.map((m) => (
              <li key={m.key}>
                <i className={`mix-${m.key}`} aria-hidden />
                {m.label}
                <b>
                  {totalSale > 0
                    ? Math.round((m.value / totalSale) * 100)
                    : 0}
                  %
                </b>
              </li>
            ))}
          </ul>
          <p className="formula">Total sale is counter + UPI + card + other</p>
        </section>
      </div>

      <section className="drawer">
        <div className="drawer-head">
          <h2>Count the notes</h2>
          <p>
            {noteCount} {noteCount === 1 ? "note" : "notes"}
            <strong>{money.format(noteTotal)}</strong>
          </p>
        </div>
        <ul className="notes">
          {NOTES.map((n) => (
            <li key={n} className={`note note-${n}`}>
              <div className="face">
                <label htmlFor={`note${n}`}>₹{n}</label>
                <output htmlFor={`note${n}`}>
                  {money.format(n * num(`note${n}`))}
                </output>
              </div>
              <div className="stepper">
                <button
                  type="button"
                  aria-label={`Remove one ₹${n} note`}
                  onClick={() => step(`note${n}`, -1)}>
                  −
                </button>
                <input
                  id={`note${n}`}
                  data-entry
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  value={values[`note${n}`] ?? ""}
                  onChange={(e) => update(`note${n}`, e.target.value, false)}
                  onKeyDown={focusNext}
                />
                <button
                  type="button"
                  aria-label={`Add one ₹${n} note`}
                  onClick={() => step(`note${n}`, 1)}>
                  +
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Settings
        cloud={cloud}
        open={settingsOpen}
        onOpen={openSettings}
        onClose={closeSettings}
      />

      <section className="drawer history">
        <div className="history-head">
          <h2>Saved reports</h2>
          {saved.length > 0 && (
            <>
              <span role="status">
                {from
                  ? `${history.length} of ${saved.length}`
                  : `${saved.length} saved`}
              </span>
              <DateDialog label={rangeLabel} title="Filter by date">
                {(close) => (
                  <>
                    <div className="quick">
                      <button type="button" onClick={lastWeek}>
                        Last 7 days
                      </button>
                      <button type="button" onClick={thisMonth}>
                        This month
                      </button>
                      <button type="button" onClick={() => showRange("", "")}>
                        All dates
                      </button>
                    </div>
                    <Calendar
                      // Remount so quick choices jump to their month.
                      key={`${from.slice(0, 7)}${to.slice(0, 7)}`}
                      from={from}
                      to={to}
                      today={today()}
                      marks={marks}
                      onPick={pickRange}
                    />
                    <p className="hint">
                      Tap one day, or a second day to make a range.
                    </p>
                    <button type="button" className="done" onClick={close}>
                      Done
                    </button>
                  </>
                )}
              </DateDialog>
            </>
          )}
        </div>
        {history.length === 0 ? (
          <p className="empty">
            {saved.length === 0
              ? "No saved reports yet. Count the drawer, then press Save."
              : "No saved reports between these dates."}
          </p>
        ) : (
          <ul>
            {history.map((day) => {
              const report = summarize(reports[day]);
              return (
                <li key={day}>
                  <time dateTime={day} aria-label={showDate(day)}>
                    <b>{day.slice(8)}</b>
                    {monthName(day)}
                  </time>
                  <p>
                    <strong>{money.format(report.noteTotal)}</strong>
                    <span>{weekday(day)}, counted</span>
                  </p>
                  <span
                    className={
                      report.difference < 0 ? "pill short-pill" : "pill"
                    }
                  >
                    {resultLine(report.difference)}
                  </span>
                  <button type="button" onClick={() => openReport(day)}>
                    Open
                  </button>
                  <button
                    type="button"
                    className="delete"
                    onClick={() => deleteReport(day)}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Only this slip goes to the printer. */}
      <section className="print-slip">
        <h2>DR Cafe</h2>
        <p>Daily cash report: {showDate(date)}</p>
        <table>
          <tbody>
            {CASH_FIELDS.map(({ key, label }) => (
              <tr key={key}>
                <td>{label}</td>
                <td>{money.format(num(key))}</td>
              </tr>
            ))}
            <tr className="print-total">
              <td>Expected cash</td>
              <td>{money.format(expected)}</td>
            </tr>
          </tbody>
        </table>
        {noteCount > 0 && (
          <table>
            <thead>
              <tr>
                <th>Note</th>
                <th>Count</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {NOTES.filter((n) => num(`note${n}`) > 0).map((n) => (
                <tr key={n}>
                  <td>₹{n}</td>
                  <td>{num(`note${n}`)}</td>
                  <td>{money.format(n * num(`note${n}`))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>Total</td>
                <td>{money.format(noteTotal)}</td>
              </tr>
            </tfoot>
          </table>
        )}
        <p className="print-result">
          {started ? resultLine(difference) : "Drawer not counted"}
        </p>
      </section>

      <a className={`dock ${status}`} href="#summary">
        <span>{started ? verdict : "Summary"}</span>
        <strong>{money.format(Math.abs(difference))}</strong>
      </a>
    </main>
  );
}
