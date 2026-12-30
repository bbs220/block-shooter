import { useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Clone, useGLTF } from "@react-three/drei";
import {
  sampleRemoteTransform,
  useGameStore,
  type PlayerState,
} from "../../stores/useGameStore";
import RemotePlayersUI from "./ui/RemotePlayersUI";
import { modelsBank, weaponModelsBank } from "../../utils/assetPaths";
import { WEAPON_BLUEPRINTS } from "@block-shooter/shared";

const INTERP_DELAY_MS = 70;

// plug your dialled-in numbers here
const REMOTE_WEAPON_TRANSFORMS: Record<
  string,
  {
    position: [number, number, number];
    rotation: [number, number, number];
    scale: number;
  }
> = {
  assaultRifle: {
    position: [-0.0006, -0.4501, 0.0243],
    rotation: [-90, 0, 180],
    scale: 0.3,
  },
  pistol: {
    position: [0.0003, -0.3913, 0.0683],
    rotation: [-90, 0, 180],
    scale: 0.3,
  },
  burstRifle: {
    position: [0.0006, -0.3855, 0.0669],
    rotation: [-90, 0, 180],
    scale: 0.3,
  },
};

const RemoteWeapon = ({
  weaponId,
  blueprintId,
}: {
  weaponId: string;
  blueprintId?: string;
}) => {
  // fallback to assault rifle if weaponid is invalid
  const safeWeaponId = modelsBank[weaponId] ? weaponId : "assaultRifle";
  const bp = blueprintId
    ? WEAPON_BLUEPRINTS.find((b) => b.id === blueprintId)
    : undefined;
  const modelUrl =
    (bp && weaponModelsBank[bp.modelKey]) || modelsBank[safeWeaponId];
  const { scene } = useGLTF(modelUrl);

  const transform =
    REMOTE_WEAPON_TRANSFORMS[safeWeaponId] ||
    REMOTE_WEAPON_TRANSFORMS.assaultRifle;

  return (
    <group
      position={transform.position}
      rotation={[
        THREE.MathUtils.degToRad(transform.rotation[0]),
        THREE.MathUtils.degToRad(transform.rotation[1]),
        THREE.MathUtils.degToRad(transform.rotation[2]),
      ]}
      scale={transform.scale}
    >
      <Clone object={scene} castShadow />
    </group>
  );
};

// pure visual robot component
export const HoverBotModel = ({
  pos,
  pitchRef,
  mainColor,
  glowColor,
}: {
  pos: { x: number; currentWeapon?: string; blueprintId?: string };
  pitchRef?: MutableRefObject<number>;
  mainColor: string;
  glowColor: string;
}) => {
  const headRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const hoverRootRef = useRef<THREE.Group>(null);

  const { nodes, materials } = useGLTF(modelsBank.robot) as unknown as {
    nodes: Record<string, THREE.Mesh>;
    materials: Record<string, THREE.MeshStandardMaterial>;
  };

  useFrame((_state, delta) => {
    // clamp pitch to max 85 degrees to prevent neck snapping
    const maxPitch = Math.PI / 2.2;
    const targetPitch = THREE.MathUtils.clamp(
      -(pitchRef?.current || 0),
      -maxPitch,
      maxPitch,
    );

    // lock Y and Z to 0 so the head never does a barrel roll
    if (headRef.current) {
      const currentPitch = headRef.current.rotation.x;
      const nextPitch = THREE.MathUtils.lerp(
        currentPitch,
        targetPitch,
        delta * 15,
      );
      headRef.current.rotation.set(nextPitch, 0, 0);
    }

    if (rightArmRef.current) {
      // bring the resting position of arm from down to forward
      const armTargetPitch = targetPitch - Math.PI / 2;

      const currentPitch = rightArmRef.current.rotation.x;
      const nextPitch = THREE.MathUtils.lerp(
        currentPitch,
        armTargetPitch,
        delta * 15,
      );
      rightArmRef.current.rotation.set(nextPitch, 0, 0);
    }

    // hover effect
    if (hoverRootRef.current) {
      hoverRootRef.current.position.y =
        -0.8 + Math.sin(performance.now() * 0.003 + pos.x) * 0.05;
    }
  });

  return (
    // axis correction
    <group ref={hoverRootRef} rotation={[0, Math.PI, 0]}>
      <group name="origin">
        <mesh castShadow receiveShadow geometry={nodes.body.geometry}>
          <meshPhysicalMaterial
            copy={materials.White_Glossy}
            color={mainColor}
          />

          <mesh castShadow receiveShadow geometry={nodes.bottom.geometry}>
            <meshPhysicalMaterial
              copy={materials.White_Glossy}
              color={mainColor}
            />
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.bottom_emissive.geometry}
            >
              <meshStandardMaterial
                copy={materials.Blue_Light}
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={2}
              />
            </mesh>
          </mesh>

          <mesh castShadow receiveShadow geometry={nodes.chest.geometry}>
            <meshPhysicalMaterial
              copy={materials.White_Glossy}
              color={mainColor}
            />
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.chest_emissive.geometry}
            >
              <meshStandardMaterial
                copy={materials.Blue_Light}
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={2}
              />
            </mesh>
          </mesh>

          <group name="hand_left_pivot" position={[0.363, 0.932, 0]}>
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.hand_left.geometry}
              position={[-0.363, -0.932, 0]}
            >
              <meshPhysicalMaterial
                copy={materials.White_Glossy}
                color={mainColor}
              />
            </mesh>
          </group>

          <group
            name="hand_right_pivot"
            ref={rightArmRef}
            position={[-0.363, 0.932, 0]}
          >
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.hand_right.geometry}
              position={[0.363, -0.932, 0]}
            >
              <meshPhysicalMaterial
                copy={materials.White_Glossy}
                color={mainColor}
              />
            </mesh>
            <RemoteWeapon
              weaponId={pos.currentWeapon || "assaultRifle"}
              blueprintId={pos.blueprintId}
            />
          </group>

          <mesh castShadow receiveShadow geometry={nodes.neck.geometry}>
            <meshPhysicalMaterial
              copy={materials.White_Glossy}
              color={mainColor}
            />
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.neck_emissive.geometry}
            >
              <meshStandardMaterial
                copy={materials.Blue_Light}
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={2}
              />
            </mesh>
          </mesh>
        </mesh>

        <group ref={headRef} name="head_pivot" position={[0, 1.384, -0.042]}>
          <mesh castShadow receiveShadow geometry={nodes.head.geometry}>
            <meshPhysicalMaterial
              copy={materials.White_Glossy}
              color={mainColor}
            />

            <mesh
              castShadow
              receiveShadow
              geometry={nodes.antenna_left_emissive.geometry}
              position={[0, -1.384, 0.042]}
            >
              <meshStandardMaterial
                copy={materials.Blue_Light}
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={2}
              />
            </mesh>
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.antenna_right_emissive.geometry}
              position={[0, -1.384, 0.042]}
            >
              <meshStandardMaterial
                copy={materials.Blue_Light}
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={2}
              />
            </mesh>
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.ear_left_emissive.geometry}
              position={[0, -1.384, 0.042]}
            >
              <meshStandardMaterial
                copy={materials.Blue_Light}
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={2}
              />
            </mesh>
            <mesh
              castShadow
              receiveShadow
              geometry={nodes.ear_right_emissive.geometry}
              position={[0, -1.384, 0.042]}
            >
              <meshStandardMaterial
                copy={materials.Blue_Light}
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={2}
              />
            </mesh>

            <mesh
              castShadow
              receiveShadow
              geometry={nodes.ears.geometry}
              position={[0, -1.384, 0.042]}
              material={materials.Black_Matt}
            />

            <mesh
              castShadow
              receiveShadow
              geometry={nodes.face_visor.geometry}
              position={[0, -1.384, 0.042]}
              material={materials.Black_Matt}
            >
              <mesh castShadow receiveShadow geometry={nodes.eyes.geometry}>
                <meshStandardMaterial
                  copy={materials.Blue_Light}
                  color={glowColor}
                  emissive={glowColor}
                  emissiveIntensity={2}
                />
              </mesh>
              <mesh castShadow receiveShadow geometry={nodes.mouth.geometry}>
                <meshStandardMaterial
                  copy={materials.Blue_Light}
                  color={glowColor}
                  emissive={glowColor}
                  emissiveIntensity={2}
                />
              </mesh>
            </mesh>
          </mesh>
        </group>
      </group>
    </group>
  );
};

// individual network entity wrapper
const RemotePlayerItem = ({ id, pos }: { id: string; pos: PlayerState }) => {
  const groupRef = useRef<THREE.Group>(null);
  const pitchRef = useRef(pos.pitch || 0);

  const mainColor =
    pos.team === "red"
      ? "#ff4444"
      : pos.team === "blue"
        ? "#4444ff"
        : pos.color;
  const glowColor =
    pos.team === "red"
      ? "#ff8888"
      : pos.team === "blue"
        ? "#8888ff"
        : "#00ffff";

  useFrame(() => {
    if (!groupRef.current) return;
    const sample = sampleRemoteTransform(id, performance.now() - INTERP_DELAY_MS);
    if (sample) {
      groupRef.current.position.set(sample.x, sample.y, sample.z);
      groupRef.current.rotation.y = sample.yaw;
      pitchRef.current = sample.pitch;
    } else {
      groupRef.current.position.set(pos.x, pos.y, pos.z);
      groupRef.current.rotation.y = pos.yaw;
      pitchRef.current = pos.pitch;
    }
  });

  return (
    <group ref={groupRef}>
      <HoverBotModel
        pos={pos}
        pitchRef={pitchRef}
        mainColor={mainColor}
        glowColor={glowColor}
      />
      <RemotePlayersUI player={pos} />
    </group>
  );
};

// main render loop
const RemotePlayers = () => {
  const players = useGameStore((state) => state.players);
  const localId = useGameStore((state) => state.localId);

  return (
    <>
      {Object.entries(players)
        .filter(([id, pos]) => id !== localId && !pos.isDead)
        .map(([id, pos]) => (
          <RemotePlayerItem key={id} id={id} pos={pos} />
        ))}
    </>
  );
};

export default RemotePlayers;

useGLTF.preload(modelsBank.robot);
