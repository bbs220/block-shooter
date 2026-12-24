import { describe, expect, it } from "vitest";
import { CHAT_LIMITS, filterChatMessage } from "./social.js";

describe("filterChatMessage", () => {
  it("censors blocked words case-insensitively", () => {
    expect(filterChatMessage("you are an IDIOT")).toBe("you are an ***");
  });

  it("trims whitespace and clamps to max length", () => {
    const longText = `  ${"a".repeat(CHAT_LIMITS.MAX_LENGTH + 40)}  `;
    expect(filterChatMessage(longText)).toHaveLength(CHAT_LIMITS.MAX_LENGTH);
  });
});
