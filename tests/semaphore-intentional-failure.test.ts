import { describe, it, expect } from "vitest";

describe("Semaphore isolated negative-control branch — NEVER MERGE", () => {
  it("must fail so the aggregate CI status is red", () => {
    expect("intentional-failure").toBe("success");
  });
});
