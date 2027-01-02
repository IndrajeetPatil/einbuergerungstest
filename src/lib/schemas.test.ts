import { describe, expect, test } from "vite-plus/test";
import type { z as zod } from "zod/mini";

import { catalogue } from "./catalogue.ts";
import {
  activeSessionSchema,
  answerInputSchema,
  backupSchema,
  catalogueSchema,
  finishInputSchema,
  masteryFilterSchema,
  progressSchema,
  settingsPatchSchema,
  startSessionInputSchema,
} from "./schemas.ts";
import { required } from "./testing.ts";

const ISO = "2026-10-31T10:00:00.000Z";
const ITEM = {
  qid: "g1",
  order: [0, 1, 2, 3],
  chosen: null,
  flagged: false,
  checked: false,
  retry: false,
  timeMs: 0,
};
const ACTIVE = {
  id: 1,
  mode: "practice",
  focus: "smart",
  state: "BE",
  startedAt: 0,
  deadline: null,
  items: [ITEM],
  index: 0,
  shownAt: 0,
};
const SESSION = {
  id: 1,
  mode: "exam",
  focus: null,
  state: "BE",
  questionCount: 33,
  startedAt: ISO,
  finishedAt: null,
  durationMs: null,
};
const ANSWER = {
  id: 1,
  sessionId: 1,
  questionId: "g1",
  position: 0,
  chosen: 0,
  correct: true,
  retry: false,
  timeMs: 1,
  answeredAt: ISO,
};
const PROGRESS = {
  version: 1,
  settings: {},
  sessions: [SESSION],
  answers: [ANSWER],
};
const [firstQuestion] = catalogue.questions;

type Case = [name: string, schema: zod.ZodMiniType, value: unknown];

const EXTRA_KEY_CASES: Case[] = [
  ["settingsPatch", settingsPatchSchema, { state: "BE", extra: 1 }],
  [
    "startSessionInput",
    startSessionInputSchema,
    { mode: "exam", focus: null, state: "BE", questionCount: 33, extra: 1 },
  ],
  [
    "answerInput",
    answerInputSchema,
    { questionId: "g1", position: 0, chosen: 0, timeMs: 1, extra: 1 },
  ],
  ["finishInput", finishInputSchema, { durationMs: 0, extra: 1 }],
  ["progress", progressSchema, { ...PROGRESS, extra: 1 }],
  [
    "storedSession",
    progressSchema,
    { ...PROGRESS, sessions: [{ ...SESSION, extra: 1 }] },
  ],
  [
    "storedAnswer",
    progressSchema,
    { ...PROGRESS, answers: [{ ...ANSWER, extra: 1 }] },
  ],
  [
    "backup",
    backupSchema,
    {
      app: "einbuergerungstest",
      exportedAt: ISO,
      progress: PROGRESS,
      extra: 1,
    },
  ],
  ["activeSession", activeSessionSchema, { ...ACTIVE, extra: 1 }],
  ["item", activeSessionSchema, { ...ACTIVE, items: [{ ...ITEM, extra: 1 }] }],
  ["catalogue", catalogueSchema, { ...catalogue, extra: 1 }],
  [
    "catalogue.source",
    catalogueSchema,
    { ...catalogue, source: { ...catalogue.source, extra: 1 } },
  ],
];

const CONSTRAINT_CASES: Case[] = [
  [
    "storedSession.id < 1",
    progressSchema,
    { ...PROGRESS, sessions: [{ ...SESSION, id: 0 }] },
  ],
  [
    "storedSession.questionCount < 1",
    progressSchema,
    { ...PROGRESS, sessions: [{ ...SESSION, questionCount: 0 }] },
  ],
  [
    "storedSession.durationMs non-integer",
    progressSchema,
    { ...PROGRESS, sessions: [{ ...SESSION, durationMs: 1.5 }] },
  ],
  [
    "answerInput.timeMs < 0",
    answerInputSchema,
    { questionId: "g1", position: 0, chosen: 0, timeMs: -1 },
  ],
  ["finishInput.durationMs < 0", finishInputSchema, { durationMs: -1 }],
  [
    "storedAnswer.id < 1",
    progressSchema,
    { ...PROGRESS, answers: [{ ...ANSWER, id: 0 }] },
  ],
  [
    "storedAnswer.sessionId < 1",
    progressSchema,
    { ...PROGRESS, answers: [{ ...ANSWER, sessionId: 0 }] },
  ],
  [
    "storedAnswer.timeMs < 0",
    progressSchema,
    { ...PROGRESS, answers: [{ ...ANSWER, timeMs: -1 }] },
  ],
  [
    "catalogue.source.url non-URL",
    catalogueSchema,
    { ...catalogue, source: { ...catalogue.source, url: "not-a-url" } },
  ],
  [
    "question.num < 1",
    catalogueSchema,
    { ...catalogue, questions: [{ ...required(firstQuestion), num: 0 }] },
  ],
  ["activeSession.id < 1", activeSessionSchema, { ...ACTIVE, id: 0 }],
  [
    "activeSession.startedAt < 0",
    activeSessionSchema,
    { ...ACTIVE, startedAt: -1 },
  ],
  [
    "activeSession.deadline < 0",
    activeSessionSchema,
    { ...ACTIVE, deadline: -1 },
  ],
  [
    "activeSession.shownAt < 0",
    activeSessionSchema,
    { ...ACTIVE, shownAt: -1 },
  ],
  ["activeSession.index < 0", activeSessionSchema, { ...ACTIVE, index: -1 }],
  [
    "activeSession.index >= items.length",
    activeSessionSchema,
    { ...ACTIVE, index: 1 },
  ],
  ["activeSession.items empty", activeSessionSchema, { ...ACTIVE, items: [] }],
  [
    "item.timeMs < 0",
    activeSessionSchema,
    { ...ACTIVE, items: [{ ...ITEM, timeMs: -1 }] },
  ],
  [
    "item.order wrong length",
    activeSessionSchema,
    { ...ACTIVE, items: [{ ...ITEM, order: [0, 1, 2] }] },
  ],
  [
    "item.order duplicate index",
    activeSessionSchema,
    { ...ACTIVE, items: [{ ...ITEM, order: [0, 0, 1, 2] }] },
  ],
];

describe("strictObject extra-key rejection", () => {
  test.each(EXTRA_KEY_CASES)(
    "rejects unexpected keys on %s",
    (_name, schema, value) => {
      expect(schema.safeParse(value).success).toBe(false);
    },
  );
});

describe("iso datetime validation", () => {
  test.each(["not-a-date", "2026-10-31", "2026-10-31T10:00:00+01:00"])(
    "rejects non-UTC ISO datetime %s",
    (bad) => {
      const cases: [zod.ZodMiniType, unknown][] = [
        [
          progressSchema,
          { ...PROGRESS, sessions: [{ ...SESSION, startedAt: bad }] },
        ],
        [
          progressSchema,
          { ...PROGRESS, sessions: [{ ...SESSION, finishedAt: bad }] },
        ],
        [
          progressSchema,
          { ...PROGRESS, answers: [{ ...ANSWER, answeredAt: bad }] },
        ],
        [
          backupSchema,
          { app: "einbuergerungstest", exportedAt: bad, progress: PROGRESS },
        ],
      ];

      expect(
        cases.every(([schema, value]) => !schema.safeParse(value).success),
      ).toBe(true);
    },
  );
});

describe("integer, range, URL, and collection constraints", () => {
  test.each(CONSTRAINT_CASES)("rejects %s", (_name, schema, value) => {
    expect(schema.safeParse(value).success).toBe(false);
  });

  test("normalises legacy negative stored session durationMs to 0", () => {
    const parsed = progressSchema.parse({
      ...PROGRESS,
      sessions: [{ ...SESSION, durationMs: -5000 }],
    });

    expect(parsed.sessions[0]?.durationMs).toBe(0);
  });
});

describe("catalogue mastery filter option schema", () => {
  test.each(["all", "mastered", "once", "missed", "new"])(
    "accepts %s",
    (option) => {
      expect(masteryFilterSchema.safeParse(option)).toStrictEqual({
        success: true,
        data: option,
      });
    },
  );

  test.each(["invalid", "", 1])("rejects %s", (option) => {
    expect(masteryFilterSchema.safeParse(option).success).toBe(false);
  });
});
