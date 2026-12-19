import { GRAVITY } from "@block-shooter/shared";
import {
  GizmoHelper,
  GizmoViewport,
  PerspectiveCamera,
} from "@react-three/drei";
import { PerfMonitor } from "r3f-monitor";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { useEffect, Suspense } from "react";
import { useTweakpane } from "../../hooks/useTweakPane";
import { useAppStore } from "../../stores/useAppStore";
import { FOV } from "../../utils/tunablesClient";
import AdsVignette from "./AdsVigette";
import ArenaGeometry from "./ArenaGeometry";
import LocalPlayer from "./LocalPlayer";
import NetworkManager from "./NetworkManager";
import RemotePlayers from "./RemotePlayers";
import SkyBox from "./SkyBox";
import SoundManager from "./SoundManager";
import ControlsDisplayUI from "./ui/ControlsDisplayUI";
import CrosshairUI from "./ui/CrosshairUI";
import KillFeedUI from "./ui/KillFeedUI";
import LocalPlayerUI from "./ui/LocalPlayerUI";
import MatchTimerUI from "./ui/MatchTimerUI";
import PlayButtonUI from "./ui/PlayButtonUI";
import ScoreboardUI from "./ui/ScoreboardUI";
import WeaponViewmodel from "./WeaponViewModel";
import LoadingScreenUI from "./ui/LoadingScreenUI";
import ConnectionStateUI from "./ui/ConnectionStateUI";
import { CanvasErrorBoundary } from "./CanvasErrorBoundary";

const PrimaryScene = () => {
  const { showPhyDebug, showGizmo, showFPS } = useTweakpane(
    { title: "🏞️ Scene", expanded: true },
    {
      showPhyDebug: { value: false, label: "physics debug" },
      showGizmo: { value: false, label: "show gizmo" },
      showFPS: { value: false, label: "show fps" },
    },
  );

  return (
    <>
      {/* rapier physics */}
      <Physics debug={showPhyDebug} gravity={[GRAVITY.x, GRAVITY.y, GRAVITY.z]}>
        <PerspectiveCamera makeDefault fov={FOV}>
          <WeaponViewmodel />
        </PerspectiveCamera>
        <GizmoHelper alignment="top-left" margin={[60, 300]}>
          <GizmoViewport labelColor="white" visible={showGizmo} />
        </GizmoHelper>
        {showFPS && (
          <PerfMonitor
            position="top-left"
            style={{ marginTop: "5rem", marginLeft: "0.5rem" }}
          />
        )}
        <SkyBox />
        <>
          {/* captures mouse and moves camera for local player */}
          <LocalPlayer />
          {/* render all players except the local one */}
          <RemotePlayers />
          {/* something to stand on */}
          <ArenaGeometry />
        </>
      </Physics>
    </>
  );
};

const PrimaryCanvas = () => {
  const { setActivePage } = useAppStore();

  const { setDpr } = useTweakpane(
    { title: "🏞️ Scene" },
    {
      setDpr: {
        value: 1,
        min: 0.1,
        max: 1,
        step: 0.1,
        label: "resolution scale",
      },
    },
  );

  useEffect(() => {
    setActivePage("ingame");
  }, [setActivePage]);

  return (
    <>
      {/* what buttons to press */}
      <ControlsDisplayUI />
      {/* cursor for aim */}
      <CrosshairUI />
      {/* container for pointer controls */}
      <PlayButtonUI />
      {/* match timer */}
      <MatchTimerUI />
      {/* scoreboard tracker */}
      <ScoreboardUI />
      {/* tiny kill feed of the match in a corner */}
      <KillFeedUI />
      {/* stuff like health and ammo */}
      <LocalPlayerUI />
      {/* network manager runs silently outside the canvas */}
      <NetworkManager />
      {/* responsible for all sounds */}
      <SoundManager />
      {/* loading ui */}
      <LoadingScreenUI />
      {/* pings status */}
      <ConnectionStateUI />
      {/* main viewport with black fallback background */}
      <CanvasErrorBoundary>
        <Canvas
          shadows="variance"
          dpr={setDpr}
          style={{ backgroundColor: "black" }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (event) => {
              event.preventDefault();
            });
          }}
        >
          {/* force scene background to black instantly */}
          <color attach="background" args={["black"]} />
          {/* group async loading to prevent individual component flashing */}
          <Suspense fallback={null}>
            <PrimaryScene />
            <AdsVignette />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </>
  );
};

export default PrimaryCanvas;
