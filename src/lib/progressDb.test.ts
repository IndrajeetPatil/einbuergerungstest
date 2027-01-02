import { describe, expect, test } from "vite-plus/test";

import { EMPTY_PROGRESS, ValidationError } from "./progress.ts";
import { decode } from "./progressDb.ts";

describe(decode, () => {
  test("returns an empty document when nothing is stored", () => {
    expect(decode(undefined)).toStrictEqual(EMPTY_PROGRESS);
  });

  test("returns a valid stored progress document", () => {
    expect(decode(EMPTY_PROGRESS)).toStrictEqual(EMPTY_PROGRESS);
  });

  test("normalises legacy negative session durationMs from v1 documents", () => {
    const legacy = {
      ...EMPTY_PROGRESS,
      sessions: [
        {
          id: 1,
          mode: "practice" as const,
          focus: "smart" as const,
          state: "BE" as const,
          questionCount: 1,
          startedAt: "2026-10-31T10:00:00.000Z",
          finishedAt: "2026-10-31T10:00:05.000Z",
          durationMs: -2500,
        },
      ],
    };

    expect(decode(legacy).sessions[0]?.durationMs).toBe(0);
  });

  test("throws ValidationError instead of ZodError on corrupt records", () => {
    expect(() => decode({ ...EMPTY_PROGRESS, extra: true })).toThrow(
      ValidationError,
    );
    expect(() => decode("corrupt")).toThrow(ValidationError);
  });
});
