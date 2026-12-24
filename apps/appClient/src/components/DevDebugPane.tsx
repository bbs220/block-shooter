import { useEffect } from "react";
import { useNavigate } from "react-router";
import {
  GAME_MODE_IDS,
  GAME_MODES,
  MAPS,
  PROD_MAP_IDS,
  ROOM_REGIONS,
  type GameMode,
  type RoomRegion,
} from "@block-shooter/shared";
import { useGameStore } from "../stores/useGameStore";
import { getSharedPane } from "../hooks/useTweakPane";

const ALL_MAP_IDS = ["arena_01", ...PROD_MAP_IDS];

const DevDebugPane = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const pane = getSharedPane();
    if (!pane) return;

    // quick launch folder on shared pane
    const launchFolder = pane.addFolder({ title: "Quick Launch", expanded: false });
    const launchState = {
      mapId: "courtyard",
      mode: "tdm" as GameMode,
      region: "global" as RoomRegion,
    };

    const mapOptions: Record<string, string> = {};
    for (const id of ALL_MAP_IDS) {
      mapOptions[MAPS[id]?.name || id] = id;
    }

    const modeOptions: Record<string, string> = {};
    for (const id of GAME_MODE_IDS) {
      modeOptions[GAME_MODES[id].name] = id;
    }

    const regionOptions: Record<string, string> = {};
    for (const r of ROOM_REGIONS) {
      regionOptions[r.toUpperCase()] = r;
    }

    launchFolder.addBinding(launchState, "mapId", {
      label: "Map",
      options: mapOptions,
    });
    launchFolder.addBinding(launchState, "mode", {
      label: "Mode",
      options: modeOptions,
    });
    launchFolder.addBinding(launchState, "region", {
      label: "Region",
      options: regionOptions,
    });
    launchFolder.addButton({ title: "Launch Match" }).on("click", () => {
      navigate(
        `/play?map=${encodeURIComponent(launchState.mapId)}&mode=${encodeURIComponent(launchState.mode)}&region=${encodeURIComponent(launchState.region)}`,
      );
    });

    // match rigging folder on shared pane
    const matchFolder = pane.addFolder({ title: "Match Rigging", expanded: false });
    const matchState = {
      red: 0,
      blue: 0,
      time: 240,
    };

    matchFolder.addBinding(matchState, "red", {
      label: "Red Score",
      min: 0,
      max: 100,
      step: 1,
    });
    matchFolder.addBinding(matchState, "blue", {
      label: "Blue Score",
      min: 0,
      max: 100,
      step: 1,
    });
    matchFolder.addBinding(matchState, "time", {
      label: "Timer (s)",
      min: 0,
      max: 600,
      step: 5,
    });
    matchFolder.addButton({ title: "Apply Rig" }).on("click", () => {
      useGameStore.setState({
        matchState: "playing",
        teamScores: { red: matchState.red, blue: matchState.blue },
        timeRemaining: matchState.time,
      });
    });
    matchFolder.addButton({ title: "Force Map Vote" }).on("click", () => {
      useGameStore.setState({
        matchState: "ended",
        mapVote: {
          active: true,
          options: ["courtyard", "crossfire"],
          counts: { courtyard: 0, crossfire: 0 },
          timeRemaining: 10,
        },
      });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === "h") {
        pane.hidden = !pane.hidden;
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      launchFolder.dispose();
      matchFolder.dispose();
    };
  }, [navigate]);

  return null;
};

export default DevDebugPane;
