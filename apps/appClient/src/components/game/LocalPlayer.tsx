import { useFrame } from "@react-three/fiber";
import { PointerLockControls } from "@react-three/drei";
import { useRef, useEffect } from "react";
import * as THREE from "three";
import { useGameStore } from "../../stores/useGameStore";
import {
  GRAVITY,
  WEAPONS,
  PLAYER_CONFIG,
  PHYSICS_CONFIG,
  MAPS,
} from "@block-shooter/shared";
import { movementState, combatState } from "../../utils/inputStates";
import { calculateHeadbobOffset } from "../../utils/headbob";
import { FOV } from "../../utils/tunablesClient";

const euler = new THREE.Euler(0, 0, 0, "YXZ");

const GROUND_Y = PLAYER_CONFIG.HALF_HEIGHT + PLAYER_CONFIG.RADIUS;

// pre-calculate bounds same as server
const currentMap = MAPS.arena_01;
const maxBoundX = currentMap.floor.width / 2 - 1.5;
const maxBoundZ = currentMap.floor.depth / 2 - 1.5;

const LocalPlayer = () => {
  const localId = useGameStore((state) => state.localId);
  const channel = useGameStore((state) => state.channel);
  const setLocked = useGameStore((state) => state.setLocked);
  const setCrosshairSpread = useGameStore((state) => state.setCrosshairSpread);

  const lastEmit = useRef(0);
  const inputSeq = useRef(0);
  const initialized = useRef(false);
  const lastShotClient = useRef(0);
  const triggerReady = useRef(true);
  const burstShotsLeft = useRef(0);
  const currentSpread = useRef(0);
  const lastReportedSpread = useRef(-1);
  const bobTime = useRef(0);
  const bobOffsetRef = useRef(0);
  const localY = useRef(GROUND_Y);
  const localVelY = useRef(0);

  const direction = useRef(new THREE.Vector3());
  const frontVector = useRef(new THREE.Vector3());
  const sideVector = useRef(new THREE.Vector3());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!useGameStore.getState().isLocked || e.repeat) return;

      const key = e.key.toLowerCase();

      // Write directly to your shared state
      if (key === "w") movementState.forward = true;
      if (key === "s") movementState.backward = true;
      if (key === "a") movementState.left = true;
      if (key === "d") movementState.right = true;
      if (key === "shift") movementState.sprint = true;

      if (key === " ") {
        movementState.jump = true;
        if (localY.current <= GROUND_Y + 0.08) {
          localVelY.current = PHYSICS_CONFIG.JUMP_FORCE;
        }
        if (channel) channel.emit("jump");
      }

      // Weapon switching
      if (key === "1" && channel) {
        burstShotsLeft.current = 0;
        channel.emit("switchWeapon", "assaultRifle");
      }
      if (key === "2" && channel) {
        burstShotsLeft.current = 0;
        channel.emit("switchWeapon", "pistol");
      }
      if (key === "3" && channel) {
        burstShotsLeft.current = 0;
        channel.emit("switchWeapon", "burstRifle");
      }

      // Reloading
      if (key === "r" && channel) channel.emit("reload");
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (key === "w") movementState.forward = false;
      if (key === "s") movementState.backward = false;
      if (key === "a") movementState.left = false;
      if (key === "d") movementState.right = false;
      if (key === "shift") movementState.sprint = false;
      if (key === " ") movementState.jump = false;
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && useGameStore.getState().isLocked) {
        combatState.isShooting = true;
      }
      if (e.button === 2 && useGameStore.getState().isLocked) {
        combatState.isAiming = true;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        combatState.isShooting = false;
        triggerReady.current = true;
      }
      if (e.button === 2) {
        combatState.isAiming = false;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [channel]);

  const emitPlayerInput = (camera: THREE.Camera) => {
    if (!channel) return;
    euler.setFromQuaternion(camera.quaternion);
    inputSeq.current += 1;
    channel.emit("playerInput", {
      forward: movementState.forward,
      backward: movementState.backward,
      left: movementState.left,
      right: movementState.right,
      sprint: movementState.sprint,
      yaw: euler.y,
      pitch: euler.x,
      seq: inputSeq.current,
    });
  };

  useFrame((state, delta) => {
    if (!localId) return;

    const camera = state.camera as THREE.PerspectiveCamera;
    const me = useGameStore.getState().players[localId];

    // clamp delta so tab switches never cause huge vertical teleports
    const safeDelta = Math.min(delta, 0.05);

    if (me) {
      // calculate the 2D distance between your local camera and the server's true position
      const dist = Math.sqrt(
        Math.pow(me.x - camera.position.x, 2) +
          Math.pow(me.z - camera.position.z, 2),
      );
      const yDrift = Math.abs(me.y - localY.current);

      // snap the camera if: initializing, dead, OR violently teleported (> 5 units away)
      if (!initialized.current || me.isDead || dist > 5.0 || yDrift > 3.0) {
        localY.current = me.y;
        localVelY.current = 0;
        camera.position.set(
          me.x,
          localY.current + PLAYER_CONFIG.EYE_LEVEL_OFFSET,
          me.z,
        );
        initialized.current = true;
      } else {
        if (dist > 0.15) {
          // softly pull camera toward authoritative server position
          const pullAlpha = 1 - Math.exp(-10 * safeDelta);
          camera.position.x = THREE.MathUtils.lerp(
            camera.position.x,
            me.x,
            pullAlpha,
          );
          camera.position.z = THREE.MathUtils.lerp(
            camera.position.z,
            me.z,
            pullAlpha,
          );
        }

        // softly reconcile predicted vertical position with server y
        if (yDrift > 0.25) {
          localY.current = THREE.MathUtils.lerp(
            localY.current,
            me.y,
            1 - Math.exp(-10 * safeDelta),
          );
        }
      }
    }

    // predict vertical jump and gravity smoothly between server snapshots
    if (!me?.isDead) {
      localVelY.current += GRAVITY.y * safeDelta;
      localY.current += localVelY.current * safeDelta;
      if (localY.current <= GROUND_Y) {
        localY.current = GROUND_Y;
        localVelY.current = 0;
      }
    }

    const currentEyeLevel = localY.current + PLAYER_CONFIG.EYE_LEVEL_OFFSET;

    if (currentSpread.current > 0) {
      currentSpread.current -= delta * 60;
      if (currentSpread.current < 0) currentSpread.current = 0;
    }

    const targetFov = combatState.isAiming ? FOV / 1.5 : FOV;
    camera.fov = THREE.MathUtils.lerp(
      camera.fov,
      targetFov,
      1 - Math.exp(-10 * delta),
    );
    camera.updateProjectionMatrix();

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

      // apply the clamped position
      camera.position.x = nextX;
      camera.position.z = nextZ;

      currentSpread.current = Math.min(currentSpread.current + delta * 30, 15);

      bobTime.current += safeDelta;

      const isGrounded = localY.current <= GROUND_Y + 0.05;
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
      const weapon = WEAPONS[me.currentWeapon];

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

    if (channel && now - lastEmit.current > 50) {
      emitPlayerInput(camera);
      lastEmit.current = now;
    }
  });

  return (
    <PointerLockControls
      selector="#play-button"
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
