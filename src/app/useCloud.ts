"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  hasSynced,
  isStaff,
  markSynced,
  readPending,
  remote,
  supabase,
  writePending,
} from "./cloud";
import { readReports, writeReports, type Reports } from "./report";
import { syncReports, type Change } from "./sync";

/** Sign-in state and background syncing for the saved reports. */
export function useCloud(onReports: (reports: Reports) => void) {
  const [email, setEmail] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const changes = useRef(0);
  const running = useRef(false);

  const syncNow = useCallback(async () => {
    if (!supabase || running.current) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    running.current = true;
    setStatus("Syncing…");
    try {
      if (!(await isStaff())) {
        setStatus("This login has no access to the reports yet.");
        return;
      }
      // Repeat if something was saved or deleted while we were busy.
      let start: number;
      let online: Reports;
      do {
        start = changes.current;
        online = await syncReports(
          remote,
          readReports(),
          readPending(),
          !hasSynced()
        );
      } while (start !== changes.current);
      writePending({});
      writeReports(online);
      markSynced();
      onReports(online);
      setStatus("All reports are saved online.");
    } catch {
      setStatus("Saved on this device. It will upload when you are online.");
    } finally {
      running.current = false;
    }
  }, [onReports]);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
      if (!session) setStatus("");
      // Supabase calls must not run inside this callback.
      else setTimeout(syncNow, 0);
    });
    window.addEventListener("online", syncNow);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("online", syncNow);
    };
  }, [syncNow]);

  /** Call after the local copy of a report has been saved or deleted. */
  const queue = (date: string, change: Change) => {
    changes.current += 1;
    const pending = { ...readPending(), [date]: change };
    // A device that has never synced must not delete what others saved.
    if (change === "delete" && !hasSynced()) delete pending[date];
    writePending(pending);
    syncNow();
  };

  const signIn = async (address: string, password: string) => {
    const { error } = await supabase!.auth.signInWithPassword({
      email: address,
      password,
    });
    return error?.message ?? "";
  };

  // Leaves the page for Google, which sends the person back here.
  const signInWithGoogle = async () => {
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    return error?.message ?? "";
  };

  const signOut = () => supabase!.auth.signOut();

  return {
    enabled: !!supabase,
    email,
    status,
    queue,
    signIn,
    signInWithGoogle,
    signOut,
  };
}
