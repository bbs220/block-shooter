import { useFrame } from "@react-three/fiber";
import { PointerLockControls } from "@react-three/drei";
import { useRef, useEffect, type ComponentRef } from "react";
import * as THREE from "three";
import { useGameStore } from "../../stores/useGameStore";
import { useAppStore } from "../../stores/useAppStore";
import {
  BLUEPRINT_STATS,
  GRAVITY,
  WEAPONS,
  PLAYER_CONFIG,
  PHYSICS_CONFIG,
  MAPS,
  getFloorHeightAt,
  resolveHorizontalWallCollisions,
} from "@block-shooter/shared";
import { movementState, combatState } from "../../utils/inputStates";
import { loadKeybinds } from "../../utils/keybinds";
import { loadLocalLoadout } from "../../utils/loadout";
import { calculateHeadbobOffset } from "../../utils/headbob";

const euler = new THREE.Euler(0, 0, 0, "YXZ");

const GROUND_Y = PLAYER_CONFIG.HALF_HEIGHT + PLAYER_CONFIG.RADIUS;

const LocalPlayer = () => {
  const localId = useGameStore((state) => state.localId);
  const channel = useGameStore((state) => state.channel);
  const setLocked = useGameStore((state) => state.setLocked);
  const setCrosshairSpread = useGameStore((state) => state.setCrosshairSpread);
  const sensitivity = useAppStore((state) => state.settings.sensitivity);
  const baseFov = useAppStore((state) => state.settings.fov);

  const lastEmit = useRef(0);
  const inputSeq = useRef(0);
  const lastReconciledSeq = useRef(0);
  const predictedHistory = useRef<
    { seq: number; x: number; y: number; z: number }[]
  >([]);
  const pendingCorrection = useRef({ x: 0, y: 0, z: 0 });
  const inputDirty = useRef(false);
  const initialized = useRef(false);
  const lastShotClient = useRef(0);
  const triggerReady = useRef(true);
  const burstShotsLeft = useRef(0);
  const chargeTimerRef = useRef(0);
  const chargeFiredRef = useRef(false);
  const currentSpread = useRef(0);
  const lastReportedSpread = useRef(-1);
  const bobTime = useRef(0);
  const bobOffsetRef = useRef(0);
  const localY = useRef(GROUND_Y);
  const localVelY = useRef(0);

  const direction = useRef(new THREE.Vector3());
  const frontVector = useRef(new THREE.Vector3());
  const sideVector = useRef(new THREE.Vector3());
  const controlsRef = useRef<ComponentRef<typeof PointerLockControls> | null>(
    null,
  );

  useEffect(() => {
    const onRequestLock = () => {
      controlsRef.current?.lock();
    };
    window.addEventListener("request-pointer-lock", onRequestLock);
    return () => {
      window.removeEventListener("request-pointer-lock", onRequestLock);
    };
  }, []);

  useEffect(() => {
    const binds = loadKeybinds();
    const initialLoadout = loadLocalLoadout();
    if (channel && initialLoadout.primaryBlueprint) {
      channel.emit("equipBlueprint", initialLoadout.primaryBlueprint);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!useGameStore.getState().isLocked || e.repeat) return;

      const key = e.key.toLowerCase();

      // write directly to shared movement state
      if (key === binds.forward) {
        movementState.forward = true;
        inputDirty.current = true;
      }
      if (key === binds.backward) {
        movementState.backward = true;
        inputDirty.current = true;
      }
      if (key === binds.left) {
        movementState.left = true;
        inputDirty.current = true;
      }
      if (key === binds.right) {
        movementState.right = true;
        inputDirty.current = true;
      }
      if (key === binds.sprint) {
        movementState.sprint = true;
        inputDirty.current = true;
      }

      if (key === binds.jump) {
        movementState.jump = true;
        if (localY.current <= GROUND_Y + 0.08) {
          localVelY.current = PHYSICS_CONFIG.JUMP_FORCE;
        }
        if (channel) channel.emit("jump");
      }

      // reloading
      if (key === binds.reload && channel) channel.emit("reload");
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (key === binds.forward) {
        movementState.forward = false;
        inputDirty.current = true;
      }
      if (key === binds.backward) {
        movementState.backward = false;
        inputDirty.current = true;
      }
      if (key === binds.left) {
        movementState.left = false;
        inputDirty.current = true;
      }
      if (key === binds.right) {
        movementState.right = false;
        inputDirty.current = true;
      }
      if (key === binds.sprint) {
        movementState.sprint = false;
        inputDirty.current = true;
      }
      if (key === binds.jump) movementState.jump = false;
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && useGameStore.getState().isLocked) {
        combatState.isShooting = true;
      }
      if (e.button === 2 && useGameStore.getState().isLocked) {
        combatState.isAiming = true;
        inputDirty.current = true;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        combatState.isShooting = false;
        triggerReady.current = true;
      }
      if (e.button === 2) {
        combatState.isAiming = false;
        inputDirty.current = true;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      if (!channel || !useGameStore.getState().isLocked || e.deltaY === 0) {
        return;
      }
      const state = useGameStore.getState();
      if (state.mode === "gun_game") return;
      const saved = loadLocalLoadout();
      const next = e.deltaY < 0 ? saved.primary : saved.secondary;
      const me = state.localId ? state.players[state.localId] : null;
      if (me?.currentWeapon === next) return;
      burstShotsLeft.current = 0;
      channel.emit("switchWeapon", next);
    };

    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("wheel", handleWheel, { passive: true });

    return () => {
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("wheel", handleWheel);
    };
  }, [channel]);

  const emitPlayerInput = (camera: THREE.Camera) => {
    if (!channel) return;
    euler.setFromQuaternion(camera.quaternion);
    inputSeq.current += 1;
    const seq = inputSeq.current;
    predictedHistory.current.push({
      seq,
      x: camera.position.x,
      y: localY.current,
      z: camera.position.z,
    });
    if (predictedHistory.current.length > 120) {
      predictedHistory.current.shift();
    }
    channel.emit("playerInput", {
      forward: movementState.forward,
      backward: movementState.backward,
      left: movementState.left,
      right: movementState.right,
      sprint: movementState.sprint,
      aiming: combatState.isAiming,
      yaw: euler.y,
      pitch: euler.x,
      seq,
    });
  };

  useFrame((state, delta) => {
    if (!localId) return;

    const camera = state.camera as THREE.PerspectiveCamera;
    const me = useGameStore.getState().players[localId];

    // clamp delta so tab switches never cause huge vertical teleports
    const safeDelta = Math.min(delta, 0.05);

    if (me) {
      const ackSeq = useGameStore.getState().selfState.lastProcessedSeq;
      const dist = Math.hypot(
        me.x - camera.position.x,
        me.z - camera.position.z,
      );
      const yDist = Math.abs(me.y - localY.current);

      // snap only on initial spawn death or large teleport desync
      if (!initialized.current || me.isDead || dist > 5.0 || yDist > 4.0) {
        localY.current = me.y;
        localVelY.current = 0;
        pendingCorrection.current.x = 0;
        pendingCorrection.current.y = 0;
        pendingCorrection.current.z = 0;
        predictedHistory.current.length = 0;
        lastReconciledSeq.current = ackSeq;
        camera.position.set(
          me.x,
          localY.current + PLAYER_CONFIG.EYE_LEVEL_OFFSET,
          me.z,
        );
        initialized.current = true;
      } else if (ackSeq > lastReconciledSeq.current) {
        // compare server state against what client predicted at that same seq
        lastReconciledSeq.current = ackSeq;
        const matchIdx = predictedHistory.current.findIndex(
          (entry) => entry.seq === ackSeq,
        );
        if (matchIdx !== -1) {
          const hist = predictedHistory.current[matchIdx];
          predictedHistory.current.splice(0, matchIdx + 1);
          const errX = me.x - hist.x;
          const errZ = me.z - hist.z;
          const errY = me.y - hist.y;
          // ignore tiny frame jitter and only queue genuine desync corrections
          if (Math.hypot(errX, errZ) > 0.35) {
            pendingCorrection.current.x = errX;
            pendingCorrection.current.z = errZ;
          }
          if (Math.abs(errY) > 0.45) {
            pendingCorrection.current.y = errY;
          }
        }
      }

      const liveMapId = useGameStore.getState().mapId;
      const currentMap = (liveMapId && MAPS[liveMapId]) || MAPS.courtyard;
      const maxBoundX = currentMap.floor.width / 2 - 1.5;
      const maxBoundZ = currentMap.floor.depth / 2 - 1.5;

      // smoothly drain any genuine prediction error without fighting latency
      const corrAlpha = 1 - Math.exp(-8 * safeDelta);
      if (Math.abs(pendingCorrection.current.x) > 0.005) {
        const stepX = pendingCorrection.current.x * corrAlpha;
        camera.position.x = THREE.MathUtils.clamp(
          camera.position.x + stepX,
          -maxBoundX,
          maxBoundX,
        );
        pendingCorrection.current.x -= stepX;
      }
      if (Math.abs(pendingCorrection.current.z) > 0.005) {
        const stepZ = pendingCorrection.current.z * corrAlpha;
        camera.position.z = THREE.MathUtils.clamp(
          camera.position.z + stepZ,
          -maxBoundZ,
          maxBoundZ,
        );
        pendingCorrection.current.z -= stepZ;
      }
      if (Math.abs(pendingCorrection.current.y) > 0.005) {
        const stepY = pendingCorrection.current.y * corrAlpha;
        localY.current = Math.max(GROUND_Y, localY.current + stepY);
        pendingCorrection.current.y -= stepY;
      }
    }

    const liveMapId = useGameStore.getState().mapId;
    const currentMap = (liveMapId && MAPS[liveMapId]) || MAPS.courtyard;
    const maxBoundX = currentMap.floor.width / 2 - 1.5;
    const maxBoundZ = currentMap.floor.depth / 2 - 1.5;

    // predict vertical jump and gravity smoothly between server snapshots
    const floorY =
      GROUND_Y +
      getFloorHeightAt(
        camera.position.x,
        camera.position.z,
        PLAYER_CONFIG.RADIUS,
        currentMap.walls,
        localY.current - GROUND_Y,
      );
    if (!me?.isDead) {
      localVelY.current += GRAVITY.y * safeDelta;
      localY.current += localVelY.current * safeDelta;
      if (localY.current <= floorY) {
        localY.current = floorY;
        if (localVelY.current < 0) localVelY.current = 0;
      }
    }

    // ignore movement and firing while eliminated
    if (me?.isDead) {
      combatState.isShooting = false;
      combatState.isAiming = false;
      return;
    }

    const currentEyeLevel = localY.current + PLAYER_CONFIG.EYE_LEVEL_OFFSET;

    if (currentSpread.current > 0) {
      currentSpread.current -= delta * 60;
      if (currentSpread.current < 0) currentSpread.current = 0;
    }

    const targetFov = combatState.isAiming ? baseFov / 1.5 : baseFov;
    const nextFov = THREE.MathUtils.lerp(
      camera.fov,
      targetFov,
      1 - Math.exp(-10 * delta),
    );
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    // read from movement state
    const forward =
      (movementState.forward ? 1 : 0) - (movementState.backward ? 1 : 0);
    const right = (movementState.left ? 1 : 0) - (movementState.right ? 1 : 0);

    if (forward !== 0 || right !== 0) {
      let aimPenalty = 1.0;

      if (combatState.isAiming && me) {
        // Pistol stays at 1.0 (0% penalty - Full speed!)
        if (me.currentWeapon === "assaultRifle") aimPenalty = 0.85; // 15% slower
        if (me.currentWeapon === "burstRifle") aimPenalty = 0.6; // 40% slower (Tactical)
      }

      // Apply the penalty to the base speed
      const baseSpeed = movementState.sprint
        ? PHYSICS_CONFIG.SPRINT_SPEED
        : PHYSICS_CONFIG.WALK_SPEED;
      const speed = baseSpeed * aimPenalty * delta;

      camera.getWorldDirection(frontVector.current);
      frontVector.current.y = 0;
      frontVector.current.normalize();

      sideVector.current
        .crossVectors(camera.up, frontVector.current)
        .normalize();

      direction.current
        .set(0, 0, 0)
        .addScaledVector(frontVector.current, forward)
        .addScaledVector(sideVector.current, right)
        .normalize()
        .multiplyScalar(speed);

      // calculate where the camera WANTS to go
      let nextX = camera.position.x + direction.current.x;
      let nextZ = camera.position.z + direction.current.z;

      // force the camera to stop exactly at the wall's inner edge
      nextX = THREE.MathUtils.clamp(nextX, -maxBoundX, maxBoundX);
      nextZ = THREE.MathUtils.clamp(nextZ, -maxBoundZ, maxBoundZ);

      const resolved = resolveHorizontalWallCollisions(
        nextX,
        nextZ,
        PLAYER_CONFIG.RADIUS,
        currentMap.walls,
        localY.current - GROUND_Y,
        localY.current + PLAYER_CONFIG.EYE_LEVEL_OFFSET,
      );
      nextX = THREE.MathUtils.clamp(resolved.x, -maxBoundX, maxBoundX);
      nextZ = THREE.MathUtils.clamp(resolved.z, -maxBoundZ, maxBoundZ);

      // apply the clamped position
      camera.position.x = nextX;
      camera.position.z = nextZ;

      currentSpread.current = Math.min(currentSpread.current + delta * 30, 15);

      bobTime.current += safeDelta;

      const isGrounded = localY.current <= floorY + 0.05;
      const targetBob = isGrounded
        ? calculateHeadbobOffset(bobTime.current, movementState.sprint)
        : 0;
      bobOffsetRef.current = THREE.MathUtils.lerp(
        bobOffsetRef.current,
        targetBob,
        1 - Math.exp(-14 * safeDelta),
      );
    } else {
      // recovery when stopping
      bobTime.current = 0; // reset timer
      bobOffsetRef.current = THREE.MathUtils.lerp(
        bobOffsetRef.current,
        0,
        1 - Math.exp(-10 * safeDelta),
      );
    }

    camera.position.y = currentEyeLevel + bobOffsetRef.current;

    const now = performance.now();

    if (me?.isDead) {
      burstShotsLeft.current = 0;
    }

    // combat state
    const currentAmmo = me?.ammo ?? 0;
    if (me && !me.isDead && !me.isReloading && currentAmmo > 0) {
      const saved = loadLocalLoadout();
      const activeBpId =
        me.currentWeapon === "pistol"
          ? saved.secondaryBlueprint
          : (saved.primaryBlueprint ?? me.blueprintId);
      const weapon =
        (activeBpId && BLUEPRINT_STATS[activeBpId]) || WEAPONS[me.currentWeapon];
      const chargeTimeMs =
        weapon.category === "Railgun"
          ? 850
          : weapon.category === "Fusion Rifle"
            ? 550
            : 0;

      // burst override: If we are in the middle of a burst, finish it
      if (burstShotsLeft.current > 0) {
        if (now - lastShotClient.current >= weapon.fireRate) {
          euler.setFromQuaternion(camera.quaternion);

          if (channel) {
            channel.emit("shoot", { yaw: euler.y, pitch: euler.x });
          }
          window.dispatchEvent(new Event("weapon-fired"));

          lastShotClient.current = now;
          burstShotsLeft.current -= 1;
          currentSpread.current = Math.min(currentSpread.current + 15, 40);
        }
      }
      // handle charge to fire weapons like fusion rifle and railgun
      else if (chargeTimeMs > 0) {
        if (combatState.isShooting && channel && !chargeFiredRef.current) {
          chargeTimerRef.current = Math.min(
            chargeTimeMs,
            chargeTimerRef.current + safeDelta * 1000,
          );
          window.dispatchEvent(
            new CustomEvent("weapon-charge", {
              detail: chargeTimerRef.current / chargeTimeMs,
            }),
          );
          if (
            chargeTimerRef.current >= chargeTimeMs &&
            now - lastShotClient.current >= weapon.fireRate
          ) {
            euler.setFromQuaternion(camera.quaternion);
            channel.emit("shoot", { yaw: euler.y, pitch: euler.x });
            window.dispatchEvent(new Event("weapon-fired"));
            lastShotClient.current = now;
            chargeTimerRef.current = 0;
            chargeFiredRef.current = true;
            window.dispatchEvent(
              new CustomEvent("weapon-charge", { detail: 0 }),
            );
          }
        } else {
          if (chargeTimerRef.current > 0) {
            chargeTimerRef.current = 0;
            window.dispatchEvent(
              new CustomEvent("weapon-charge", { detail: 0 }),
            );
          }
          if (!combatState.isShooting) {
            chargeFiredRef.current = false;
          }
        }
      }
      // handle standard shooting
      else if (combatState.isShooting && channel) {
        if (now - lastShotClient.current >= weapon.fireRate) {
          if (weapon.mode === "auto" || triggerReady.current) {
            // fire the first shot immediately regardless of weapon mode
            euler.setFromQuaternion(camera.quaternion);

            channel.emit("shoot", { yaw: euler.y, pitch: euler.x });
            window.dispatchEvent(new Event("weapon-fired"));

            lastShotClient.current = now;
            currentSpread.current = Math.min(currentSpread.current + 15, 40);

            // if it's a burst weapon, queue up the remaining shots
            if (weapon.mode === "burst") {
              // queue (Max Shots - 1) because just fired the first one above
              burstShotsLeft.current = Math.min(3, currentAmmo) - 1;
            }

            // lock the trigger for non-auto weapons so you can't hold it down
            if (weapon.mode !== "auto") {
              triggerReady.current = false;
            }
          }
        }
      }
    }

    // only update zustand store when spread changes meaningfully
    if (
      Math.abs(currentSpread.current - lastReportedSpread.current) > 0.05 ||
      (currentSpread.current === 0 && lastReportedSpread.current !== 0)
    ) {
      lastReportedSpread.current = currentSpread.current;
      setCrosshairSpread(currentSpread.current);
    }

    if (channel && (inputDirty.current || now - lastEmit.current > 33)) {
      inputDirty.current = false;
      emitPlayerInput(camera);
      lastEmit.current = now;
    }
  });

  return (
    <PointerLockControls
      ref={controlsRef}
      pointerSpeed={sensitivity}
      onLock={() => setLocked(true)}
      onUnlock={() => {
        setLocked(false);
        movementState.forward = false;
        movementState.backward = false;
        movementState.left = false;
        movementState.right = false;
        movementState.sprint = false;
        movementState.jump = false;
        combatState.isShooting = false;
        combatState.isAiming = false;
        triggerReady.current = true;
        burstShotsLeft.current = 0;
        if (channel) {
          inputSeq.current += 1;
          channel.emit("playerInput", {
            forward: false,
            backward: false,
            left: false,
            right: false,
            sprint: false,
            aiming: false,
            yaw: euler.y,
            pitch: euler.x,
            seq: inputSeq.current,
          });
        }
      }}
    />
  );
};

export default LocalPlayer;
