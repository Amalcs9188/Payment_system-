/** Supabase connection. Null when the app has no database configured. */
import { createClient } from "@supabase/supabase-js";
import type { Reports } from "./report";
import type { Pending, Remote } from "./sync";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// The publishable key is public by design; the database rules do the guarding.
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;

export const supabase = url && key ? createClient(url, key) : null;

export const remote: Remote = {
  async list() {
    const { data, error } = await supabase!
      .from("reports")
      .select("date, entries");
    if (error) throw error;
    return Object.fromEntries(
      data.map((row) => [row.date, row.entries])
    ) as Reports;
  },
  async save(date, entries) {
    const { error } = await supabase!
      .from("reports")
      .upsert({ date, entries, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
  async remove(date) {
    const { error } = await supabase!.from("reports").delete().eq("date", date);
    if (error) throw error;
  },
};

/** A signed-in user not on the staff list sees nothing, so say so. */
export async function isStaff() {
  const { data, error } = await supabase!.from("staff").select("user_id");
  if (error) throw error;
  return data.length > 0;
}

const PENDING_KEY = "drcafe.pending";
const SYNCED_KEY = "drcafe.synced";

export function readPending(): Pending {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? "{}") as Pending;
  } catch {
    return {};
  }
}

export function writePending(pending: Pending) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    // Storage is blocked; the report list already tells the user.
  }
}

export const hasSynced = () => localStorage.getItem(SYNCED_KEY) === "yes";
export const markSynced = () => localStorage.setItem(SYNCED_KEY, "yes");
