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

  test("throws ValidationError instead of ZodError on corrupt records", () => {
    expect(() => decode({ ...EMPTY_PROGRESS, extra: true })).toThrow(
      ValidationError,
    );
    expect(() => decode("corrupt")).toThrow(ValidationError);
  });
});
