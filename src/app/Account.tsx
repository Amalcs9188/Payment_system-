"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { useCloud } from "./useCloud";
import People from "./People";

/** Sign-in form, or who is signed in and whether reports are online. */
export default function Account({
  cloud,
}: {
  cloud: ReturnType<typeof useCloud>;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // A refused Google sign-in comes back with the reason in the address.
  useEffect(() => {
    const reason = new URLSearchParams(
      window.location.hash.slice(1) || window.location.search
    ).get("error_description");
    if (reason) setError(reason);
  }, []);
  if (!cloud.enabled) return null;

  if (cloud.email) {
    return (
      <div className="account">
        <p role="status">
          Signed in as {cloud.email}. {cloud.status}
        </p>
        <button type="button" onClick={cloud.signOut}>
          Sign out
        </button>
        <People key={cloud.email} />
      </div>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(
      await cloud.signIn(
        String(form.get("email")),
        String(form.get("password"))
      )
    );
    setBusy(false);
  };

  return (
    <form className="account" onSubmit={submit}>
      <p>Sign in to keep reports online and see them on every device.</p>
      <input
        name="email"
        type="email"
        required
        autoComplete="username"
        placeholder="Email"
        aria-label="Email"
      />
      <input
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="Password"
        aria-label="Password"
      />
      <button type="submit" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <button
        type="button"
        onClick={async () => setError(await cloud.signInWithGoogle())}
      >
        {/* Google's "G", in its own colours as their button rules ask. */}
        <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.8-6.8C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.700 7.200l7.700 6C44.4 38 47 31.900 47 24.600z"
          />
          <path
            fill="#FBBC05"
            d="M10.5 28.6c-.5-1.400-.8-3-.8-4.600s.3-3.200.8-4.600l-8-6.200C.9 16.500 0 20.100 0 24s.9 7.500 2.600 10.800l7.900-6.200z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-5 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.2C6.500 42.6 14.6 48 24 48z"
          />
        </svg>
        Sign in with Google
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
