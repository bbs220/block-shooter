export const gridTextures: Record<string, string> = {
  green2: "/images/prototypeTextures/green/green_texture2_text.png",
  dark2: "/images/prototypeTextures/dark/dark_texture2_text.png",
};

export const iconBank: Record<string, string> = {
  assaultRifle: "/images/assault_rifle.png",
  burstRifle: "/images/burst_rifle.png",
  pistol: "/images/pistol.png",
};

export const soundBank: Record<string, string> = {
  click: "/sounds/click.mp3",
  hit: "/sounds/hitMarker.mp3",
  kill: "/sounds/kill.mp3",
  thunder: "/sounds/thunder.mp3",
  pistolFire: "/sounds/pistolFire.mp3",
  pistolReload: "/sounds/pistolReload.mp3",
  assaultRifleFire: "/sounds/assaultRifleFire.mp3",
  assaultRifleReload: "/sounds/assaultRifleReload.mp3",
  burstRifleFire: "/sounds/burstRifleFire.mp3",
  burstRifleReload: "/sounds/burstRifleReload.mp3",
  hubMusic: "/sounds/hub-music.mp3",
};

export const modelsBank: Record<string, string> = {
  assaultRifle: "/models/assault_rifle_00.glb",
  burstRifle: "/models/burst_rifle_00.glb",
  pistol: "/models/pistol_00.glb",
  robot: "/models/robot.glb",
};

// full extracted arsenal kept separate to avoid preloading all models on boot
export const weaponModelsBank: Record<string, string> = {
  assault_rifle_00: "/models/assault_rifle_00.glb",
  assault_rifle_01: "/models/assault_rifle_01.glb",
  assault_rifle_02: "/models/assault_rifle_02.glb",
  burst_rifle_00: "/models/burst_rifle_00.glb",
  burst_rifle_01: "/models/burst_rifle_01.glb",
  burst_rifle_02: "/models/burst_rifle_02.glb",
  flamethrower_00: "/models/flamethrower_00.glb",
  fusion_rifle_00: "/models/fusion_rifle_00.glb",
  fusion_rifle_01: "/models/fusion_rifle_01.glb",
  fusion_rifle_02: "/models/fusion_rifle_02.glb",
  fusion_rifle_03: "/models/fusion_rifle_03.glb",
  fusion_rifle_04: "/models/fusion_rifle_04.glb",
  pistol_00: "/models/pistol_00.glb",
  pistol_01: "/models/pistol_01.glb",
  pistol_02: "/models/pistol_02.glb",
  pistol_03: "/models/pistol_03.glb",
  pistol_04: "/models/pistol_04.glb",
  railgun_00: "/models/railgun_00.glb",
  shotgun_00: "/models/shotgun_00.glb",
  shotgun_01: "/models/shotgun_01.glb",
  smg_00: "/models/smg_00.glb",
  smg_01: "/models/smg_01.glb",
  smg_02: "/models/smg_02.glb",
  smg_03: "/models/smg_03.glb",
  smg_04: "/models/smg_04.glb",
  smg_05: "/models/smg_05.glb",
  smg_06: "/models/smg_06.glb",
  sniper_00: "/models/sniper_00.glb",
  sniper_01: "/models/sniper_01.glb",
};

export const skyboxBank = {
  dawn: {
    px: "/images/dawnSkybox/px.png",
    nx: "/images/dawnSkybox/nx.png",
    py: "/images/dawnSkybox/py.png",
    ny: "/images/dawnSkybox/ny.png",
    pz: "/images/dawnSkybox/pz.png",
    nz: "/images/dawnSkybox/nz.png",
  },
  afternoon: {
    px: "/images/daySkybox/px.png",
    nx: "/images/daySkybox/nx.png",
    py: "/images/daySkybox/py.png",
    ny: "/images/daySkybox/ny.png",
    pz: "/images/daySkybox/pz.png",
    nz: "/images/daySkybox/nz.png",
  },
  evening: {
    px: "/images/eveningSkybox/px.png",
    nx: "/images/eveningSkybox/nx.png",
    py: "/images/eveningSkybox/py.png",
    ny: "/images/eveningSkybox/ny.png",
    pz: "/images/eveningSkybox/pz.png",
    nz: "/images/eveningSkybox/nz.png",
  },
  night: {
    px: "/images/nightSkybox/px.png",
    nx: "/images/nightSkybox/nx.png",
    py: "/images/nightSkybox/py.png",
    ny: "/images/nightSkybox/ny.png",
    pz: "/images/nightSkybox/pz.png",
    nz: "/images/nightSkybox/nz.png",
  },
};
