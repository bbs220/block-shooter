// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import MatchTimerUI from "./MatchTimerUI";
import { useGameStore } from "../../../stores/useGameStore";

describe("MatchTimerUI", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    useGameStore.setState({
      matchState: "playing",
      mode: "tdm",
      timeRemaining: 125,
      teamScores: { red: 12, blue: 8 },
    });
  });

  it("renders Team Deathmatch with team scores", () => {
    render(<MatchTimerUI />);
    expect(screen.getByText("Team Deathmatch")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("8")).toBeTruthy();
    expect(screen.getByText("02:05")).toBeTruthy();
  });

  it("renders Free For All without team scores", () => {
    useGameStore.setState({ mode: "ffa" });
    render(<MatchTimerUI />);
    expect(screen.getByText("Free For All")).toBeTruthy();
    expect(screen.queryByText("12")).toBeNull();
    expect(screen.queryByText("8")).toBeNull();
  });
});
