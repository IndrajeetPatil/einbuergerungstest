// Keeps the progress document in IndexedDB. Each change reads, transforms, and
// writes the document in one readwrite transaction, so two open tabs cannot
// overwrite each other's answers, and a change that throws writes nothing.
import { openDB } from "idb";
import type { DBSchema, IDBPDatabase } from "idb";

import { EMPTY_PROGRESS, parse } from "./progress.ts";
import type { Change } from "./progress.ts";
import { progressSchema } from "./schemas.ts";
import type { Progress } from "./schemas.ts";

const DB_NAME = "einbuergerungstest";
const DB_VERSION = 1;
const STORE = "progress";
const KEY = "progress";

/** Stored values stay `unknown` until `progressSchema` has checked them. */
interface ProgressDb extends DBSchema {
  [STORE]: { key: string; value: unknown };
}

let connection: Promise<IDBPDatabase<ProgressDb>> | null = null;

/** Asks the browser not to evict the data under storage pressure. */
async function persist(): Promise<void> {
  try {
    await navigator.storage.persist();
  } catch {
    // Best effort: without it the data is kept unless storage runs short.
  }
}

async function openDatabase(): Promise<IDBPDatabase<ProgressDb>> {
  void persist();
  return openDB<ProgressDb>(DB_NAME, DB_VERSION, {
    // Version upgrades are the place for future schema migrations.
    upgrade: (db) => {
      db.createObjectStore(STORE);
    },
  });
}

async function database(): Promise<IDBPDatabase<ProgressDb>> {
  connection ??= openDatabase();
  return connection;
}

/**
 * Validates a raw IndexedDB value as a progress document.
 * @param stored - Value read from IndexedDB, or `undefined` when empty.
 * @returns The validated progress document.
 */
function decode(stored: unknown): Progress {
  return stored === undefined ? EMPTY_PROGRESS : parse(progressSchema, stored);
}

/**
 * Reads the progress document.
 * @param view - What to compute from it.
 * @returns The computed value.
 */
async function readProgress<Result>(
  view: (progress: Progress) => Result,
): Promise<Result> {
  const db = await database();
  return view(decode(await db.get(STORE, KEY)));
}

/**
 * Applies a change to the progress document in one transaction.
 * @param change - Pure transformation; throwing writes nothing.
 * @returns What the change returns, once the write has been committed.
 */
async function changeProgress<Result>(
  change: (progress: Progress) => Change<Result>,
): Promise<Result> {
  const db = await database();
  const transaction = db.transaction(STORE, "readwrite");
  // The write is queued only once the change has succeeded, so a change that
  // throws leaves the transaction to complete without writing.
  const next = change(decode(await transaction.store.get(KEY)));
  await Promise.all([
    transaction.store.put(next.progress, KEY),
    transaction.done,
  ]);
  return next.result;
}

export { changeProgress, decode, readProgress };
