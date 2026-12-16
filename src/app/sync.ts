/**
 * Keeps this device's saved reports and the online copy in step.
 * Saves and deletes are queued until they reach the server.
 */
import type { Reports, Values } from "./report";

export type Change = "save" | "delete";
export type Pending = Record<string, Change>;

export interface Remote {
  list(): Promise<Reports>;
  save(date: string, values: Values): Promise<void>;
  remove(date: string): Promise<void>;
}

/**
 * Sends queued changes, then returns what the server holds. On the first sync
 * of a device, reports the server has never seen are sent up too.
 * Throws if the server can't be reached, leaving the queue to be retried.
 */
export async function syncReports(
  remote: Remote,
  local: Reports,
  pending: Pending,
  firstTime: boolean
): Promise<Reports> {
  const queue: Pending = { ...pending };
  if (firstTime) {
    const online = await remote.list();
    for (const date of Object.keys(local)) {
      if (!online[date] && !queue[date]) queue[date] = "save";
    }
  }
  for (const [date, change] of Object.entries(queue)) {
    if (change === "delete") await remote.remove(date);
    else if (local[date]) await remote.save(date, local[date]);
  }
  return remote.list();
}
