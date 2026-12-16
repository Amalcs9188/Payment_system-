"use client";

import { useEffect, useRef } from "react";
import Account from "./Account";
import type { useCloud } from "./useCloud";

/** Sign-in and people, in a panel opened from the top of the page. */
export default function Settings({
  cloud,
  open,
  onOpen,
  onClose,
}: {
  cloud: ReturnType<typeof useCloud>;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  // A refused Google sign-in returns here; show the panel with the reason.
  useEffect(() => {
    const back = window.location.hash + window.location.search;
    if (back.includes("error_description")) onOpen();
  }, [onOpen]);

  return (
    <dialog
      ref={dialog}
      className="settings"
      aria-labelledby="settings-title"
      onClose={onClose}
      // The dialog itself is only hit when the backdrop is clicked.
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div>
        <header>
          <h2 id="settings-title">Settings</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <Account cloud={cloud} />
      </div>
    </dialog>
  );
}
