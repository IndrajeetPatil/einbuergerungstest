// Runtime schemas for every value that crosses a trust boundary: the bundled
// catalogue, progress-store inputs, IndexedDB records, backup files, and
// localStorage. Types are inferred from them, so validation and typing cannot
// drift apart. Values the app computes itself are plain types.
import { z as zod } from "zod/mini";

const OPTION_COUNT = 4;
const text = zod.string();
const nullableText = zod.nullable(text);
const atLeastZero = zod.minimum(0);
const atLeastOne = zod.minimum(1);
const count = zod.int().check(atLeastZero);
const positiveId = zod.int().check(atLeastOne);
const duration = zod.number().check(atLeastZero);
/**
 * Older v1 documents could persist negative `discardSession` durations on clock
 * skew; normalise them at the storage boundary so existing records stay readable.
 */
const clampedStoredInt = zod.pipe(
  zod.int(),
  zod.transform((value) => Math.max(0, value)),
);
const LAST_OPTION = OPTION_COUNT - 1;

const STATE_CODES = [
  "BW",
  "BY",
  "BE",
  "BB",
  "HB",
  "HH",
  "HE",
  "MV",
  "NI",
  "NW",
  "RP",
  "SL",
  "SN",
  "ST",
  "SH",
  "TH",
] as const;

const stateCodeSchema = zod.enum(STATE_CODES);
type StateCode = zod.infer<typeof stateCodeSchema>;

const optionIndexSchema = zod
  .int()
  .check(atLeastZero, zod.maximum(LAST_OPTION));

const masteryFilterSchema = zod.enum([
  "all",
  "mastered",
  "once",
  "missed",
  "new",
]);

const localisedQuestionSchema = zod.strictObject({
  q: text,
  o: zod.tuple([text, text, text, text]),
});

const questionSchema = zod.strictObject({
  id: text,
  num: positiveId,
  state: zod.nullable(stateCodeSchema),
  de: localisedQuestionSchema,
  en: localisedQuestionSchema,
  answer: optionIndexSchema,
  image: nullableText,
  credit: nullableText,
  explanation: zod.strictObject({ en: text, de: nullableText }),
  keepOrder: zod.boolean(),
});
type Question = zod.infer<typeof questionSchema>;

const catalogueSchema = zod.strictObject({
  source: zod.strictObject({
    title: text,
    publisher: text,
    edition: text,
    url: zod.url(),
    sha256: text,
  }),
  states: zod.array(
    zod.strictObject({ code: stateCodeSchema, de: text, en: text }),
  ),
  questions: zod.array(questionSchema),
});
type Catalogue = zod.infer<typeof catalogueSchema>;

const modeSchema = zod.enum(["exam", "practice"]);
type Mode = zod.infer<typeof modeSchema>;

const focusSchema = zod.enum([
  "smart",
  "new",
  "mistakes",
  "state",
  "all",
  "selected",
]);
type Focus = zod.infer<typeof focusSchema>;

const isoDateSchema = zod.iso.date();
const isoDatetimeSchema = zod.iso.datetime();

const settingsSchema = zod.strictObject({
  state: zod.nullable(stateCodeSchema),
  examDate: zod.nullable(isoDateSchema),
  showEnglish: zod.boolean(),
  shuffleOptions: zod.boolean(),
});
type Settings = zod.infer<typeof settingsSchema>;

const settingsPatchSchema = zod.partial(settingsSchema);
type SettingsPatch = zod.infer<typeof settingsPatchSchema>;

/** A session as stored; open sessions have no `finishedAt` yet. */
const storedSessionSchema = zod.strictObject({
  id: positiveId,
  mode: modeSchema,
  focus: zod.nullable(focusSchema),
  state: stateCodeSchema,
  questionCount: positiveId,
  startedAt: isoDatetimeSchema,
  finishedAt: zod.nullable(isoDatetimeSchema),
  durationMs: zod.nullable(clampedStoredInt),
});
type StoredSession = zod.infer<typeof storedSessionSchema>;

/** A finished session with its score. */
interface SessionSummary extends StoredSession {
  finishedAt: string;
  /** First attempts only; retries inside a practice session do not count. */
  answered: number;
  correct: number;
}

interface QuestionStat {
  attempts: number;
  correct: number;
  lastAt: string;
  /** Most recent results first: `1` = correct, `0` = wrong (at most 5). */
  recent: string;
}

interface Summary {
  settings: Settings;
  sessions: SessionSummary[];
  stats: Record<string, QuestionStat>;
}

const answerInputSchema = zod.strictObject({
  questionId: text,
  position: count,
  /** Catalogue option index, or null when an exam question was left blank. */
  chosen: zod.nullable(optionIndexSchema),
  timeMs: zod.nullable(duration),
  retry: zod.optional(zod.boolean()),
});
type AnswerInput = zod.infer<typeof answerInputSchema>;

const startSessionInputSchema = zod.strictObject({
  mode: modeSchema,
  focus: zod.nullable(focusSchema),
  state: stateCodeSchema,
  questionCount: positiveId,
});
type StartSessionInput = zod.infer<typeof startSessionInputSchema>;

const finishInputSchema = zod.strictObject({
  answers: zod.optional(zod.array(answerInputSchema)),
  durationMs: zod.optional(duration),
});

/** One answer as stored, judged against the official key when saved. */
const storedAnswerSchema = zod.strictObject({
  id: positiveId,
  sessionId: positiveId,
  questionId: text,
  position: count,
  chosen: zod.nullable(optionIndexSchema),
  correct: zod.boolean(),
  retry: zod.boolean(),
  timeMs: zod.nullable(count),
  answeredAt: isoDatetimeSchema,
});
type StoredAnswer = zod.infer<typeof storedAnswerSchema>;

/** Everything the browser keeps about your progress, as one document. */
const progressSchema = zod.strictObject({
  version: zod.literal(1),
  settings: settingsPatchSchema,
  sessions: zod.array(storedSessionSchema),
  answers: zod.array(storedAnswerSchema),
  /**
   * The next session id. Ids are never reused, even after a reset or import,
   * so a session still open in another tab cannot write into a newer one.
   * Older documents lack it and count from their highest id.
   */
  nextSessionId: zod.optional(positiveId),
});
type Progress = zod.infer<typeof progressSchema>;

/** An exported backup file. */
const backupSchema = zod.strictObject({
  app: zod.literal("einbuergerungstest"),
  exportedAt: isoDatetimeSchema,
  progress: progressSchema,
});
type Backup = zod.infer<typeof backupSchema>;

const itemSchema = zod.strictObject({
  qid: text,
  /** Catalogue option indices in display order. */
  order: zod.array(optionIndexSchema).check(
    zod.length(OPTION_COUNT),
    zod.refine(
      (order) => new Set(order).size === OPTION_COUNT,
      "options must each appear once",
    ),
  ),
  /** Catalogue index of the chosen option. */
  chosen: zod.nullable(optionIndexSchema),
  flagged: zod.boolean(),
  /** Practice: the answer has been checked and feedback shown. */
  checked: zod.boolean(),
  /** Practice: a second chance at a question missed earlier. */
  retry: zod.boolean(),
  timeMs: duration,
});
type Item = zod.infer<typeof itemSchema>;

const activeSessionSchema = zod
  .strictObject({
    id: positiveId,
    mode: modeSchema,
    focus: zod.nullable(focusSchema),
    state: stateCodeSchema,
    startedAt: duration,
    /** Exam: wall-clock deadline (ms), so reloading does not reset the timer. */
    deadline: zod.nullable(duration),
    items: zod.array(itemSchema).check(zod.minLength(1)),
    index: count,
    /** When the current question was shown (ms); used to time answers. */
    shownAt: duration,
  })
  .check(
    zod.refine(
      (session) => session.index < session.items.length,
      "index must be within items",
    ),
  );
type ActiveSession = zod.infer<typeof activeSessionSchema>;

const themeSchema = zod.enum(["light", "dark"]);
type Theme = zod.infer<typeof themeSchema>;

export {
  stateCodeSchema,
  masteryFilterSchema,
  catalogueSchema,
  isoDateSchema,
  settingsPatchSchema,
  answerInputSchema,
  startSessionInputSchema,
  finishInputSchema,
  progressSchema,
  backupSchema,
  activeSessionSchema,
  themeSchema,
};
export type {
  StateCode,
  Question,
  Catalogue,
  Mode,
  Focus,
  Settings,
  SettingsPatch,
  SessionSummary,
  QuestionStat,
  Summary,
  AnswerInput,
  StartSessionInput,
  StoredSession,
  StoredAnswer,
  Progress,
  Backup,
  Item,
  ActiveSession,
  Theme,
};
