"use client";

import { useState } from "react";
import { showDate } from "./report";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/** yyyy-mm-dd for a day counted from the 1st; overflow rolls into next month. */
export const isoDay = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

/**
 * One month. Days with a saved report carry a dot: green when the drawer
 * tallied or had extra, red when it was short.
 */
export default function Calendar({
  from,
  to,
  today,
  marks,
  onPick,
}: {
  from: string;
  to: string;
  today: string;
  marks: Record<string, "good" | "short">;
  onPick: (day: string) => void;
}) {
  const [shown, setShown] = useState(() => {
    const [year, month] = (to || from || today).split("-").map(Number);
    return { year, month: month - 1 };
  });
  const { year, month } = shown;
  const first = new Date(Date.UTC(year, month, 1));
  const blanks = (first.getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const move = (by: number) => {
    const next = new Date(Date.UTC(year, month + by, 1));
    setShown({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };

  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" aria-label="Previous month" onClick={() => move(-1)}>
          ‹
        </button>
        <strong aria-live="polite">
          {first.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </strong>
        <button type="button" aria-label="Next month" onClick={() => move(1)}>
          ›
        </button>
      </div>
      <div className="calendar-grid">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank${i}`} />
        ))}
        {Array.from({ length }, (_, i) => {
          const day = isoDay(year, month, i + 1);
          const end = day === from || day === to;
          const within = from && to && day > from && day < to;
          const mark = marks[day];
          return (
            <button
              key={day}
              type="button"
              className={[
                end ? "end" : within ? "within" : "",
                day === today ? "now" : "",
                mark ?? "",
              ].join(" ")}
              aria-pressed={end}
              aria-label={`${showDate(day)}${
                mark ? `, saved${mark === "short" ? ", short" : ""}` : ""
              }`}
              onClick={() => onPick(day)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
