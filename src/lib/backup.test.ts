import { expect, test } from "vite-plus/test";

import { fromBackup, replaceProgress, toBackup } from "./backup.ts";
import { question } from "./catalogue.ts";
import {
  EMPTY_PROGRESS,
  ValidationError,
  finishSession,
  recordAnswer,
  startSession,
} from "./progress.ts";
import type { Backup, Progress } from "./schemas.ts";
import { required } from "./testing.ts";

const AT = new Date(Date.UTC(2026, 9, 31, 10, 0, 0));
const RIGHT = question("g1").answer;
const WRONG = (RIGHT + 1) % 4;
const PRACTICE = {
  mode: "practice",
  focus: "smart",
  state: "BE",
  questionCount: 1,
} as const;
const ANSWER = { questionId: "g1", position: 0, chosen: RIGHT, timeMs: 1 };

/**
 * Progress with one finished practice session and one right answer.
 * @returns The document.
 */
function sample(): Progress {
  const started = startSession(EMPTY_PROGRESS, PRACTICE, AT);
  const sessionId = started.result;
  const { progress } = recordAnswer(started.progress, {
    sessionId,
    input: ANSWER,
    now: AT,
  });

  return finishSession(progress, { sessionId, now: AT }).progress;
}

/**
 * A backup of the sample whose answers were edited.
 * @param edit - Changes every answer in place.
 * @returns The edited backup.
 */
function edited(edit: (answer: Progress["answers"][number]) => void): Backup {
  const backup = structuredClone(toBackup(sample()));
  for (const answer of backup.progress.answers) {
    edit(answer);
  }
  return backup;
}

test("round-trips a backup through JSON", () => {
  const original = sample();
  const backup = toBackup(original, AT);

  expect(backup).toMatchObject({
    app: "einbuergerungstest",
    exportedAt: AT.toISOString(),
  });
  expect(fromBackup(structuredClone(backup))).toStrictEqual(original);
});

test("judges imported answers again instead of trusting the file", () => {
  const tampered = edited((answer) => {
    answer.chosen = WRONG;
    answer.correct = true;
  });

  expect(fromBackup(tampered).answers[0]?.correct).toBe(false);
});

test("normalises legacy negative session durationMs in imported backups", () => {
  const backup = structuredClone(toBackup(sample()));
  const session = required(backup.progress.sessions[0]);
  session.durationMs = -4000;

  expect(fromBackup(backup).sessions[0]?.durationMs).toBe(0);
});

test.each([
  { name: "another app's file", value: { app: "other" } },
  { name: "a file that is not an object", value: "progress" },
  {
    name: "an answer without its session",
    value: toBackup({ ...sample(), sessions: [] }),
  },
  {
    name: "an unknown question",
    value: edited((answer) => {
      answer.questionId = "g999";
    }),
  },
  {
    name: "unexpected fields",
    value: { ...toBackup(sample()), extra: true },
  },
])("rejects $name", ({ value }) => {
  expect(() => fromBackup(value)).toThrow(ValidationError);
});

test("never reuses a session id after a reset", () => {
  const started = startSession(EMPTY_PROGRESS, PRACTICE, AT);
  const reset = replaceProgress(started.progress, EMPTY_PROGRESS, AT);
  const next = startSession(reset, PRACTICE);

  expect(next.result).toBe(started.result + 1);
  expect(() =>
    recordAnswer(next.progress, { sessionId: started.result, input: ANSWER }),
  ).toThrow(/unknown session/u);
});

test("continues after imported ids and closes open imported sessions", () => {
  const local = startSession(EMPTY_PROGRESS, PRACTICE, AT);
  let imported = EMPTY_PROGRESS;
  for (const second of [1, 2, 3]) {
    ({ progress: imported } = startSession(
      imported,
      PRACTICE,
      new Date(Date.UTC(2026, 9, 31, 10, 0, second)),
    ));
  }
  imported = recordAnswer(imported, {
    sessionId: 3,
    input: ANSWER,
    now: AT,
  }).progress;
  const replaced = replaceProgress(local.progress, imported, AT);

  expect(replaced.sessions.map((session) => session.id)).toStrictEqual([3]);
  expect(replaced.sessions[0]?.finishedAt).toBe(AT.toISOString());
  expect(startSession(replaced, PRACTICE).result).toBe(4);
});
