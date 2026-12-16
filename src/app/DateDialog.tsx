"use client";

import { useRef, useState, type ReactNode } from "react";

/** A button that opens its contents in a panel over the page. */
export default function DateDialog({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: (close: () => void) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        className="date-button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            d="M7 3v4M17 3v4M4 10h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"
          />
        </svg>
        {label}
      </button>
      <dialog
        ref={dialog}
        className="picker"
        aria-label={title}
        onClose={() => setOpen(false)}
        // The dialog itself is only hit when the backdrop is clicked.
        onClick={(event) => event.target === dialog.current && close()}
      >
        {/* Mounted only while open, so the calendar starts on the right month. */}
        {open && <div>{children(close)}</div>}
      </dialog>
    </>
  );
}
