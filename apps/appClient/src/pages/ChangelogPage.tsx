import { Terminal } from "lucide-react";
import AppShell from "../layout/AppShell";

type ChangelogEntry = {
  version: string;
  date: string;
  tag: string;
  sections: { title: string; items: string[] }[];
};

const CHANGELOG: ChangelogEntry[] = [
  {
    version: "v0.3.0",
    date: "Dec 29, 2026",
    tag: "LATEST",
    sections: [
      {
        title: "Audio, Cosmetics & Persistence",
        items: [
          "Switched all weapon firing and reload sounds to procedural Web Audio API synthesis (removed old unused .mp3 assets including thunder.mp3)",
          "Added burst (SLAB-9 TAC) and auto (SLAB-9 OPS) pistol variants",
          "Added per-category viewmodel alignment and remote player blueprint models",
          "Applied equipped weapon skin color tinting in-match via WeaponViewModel",
          "Added Drizzle-backed GET/PUT /api/loadout persistence with relaxed validation",
        ],
      },
      {
        title: "Maps, Shaders & Visuals",
        items: [
          "Replaced dark skyboxes/Environment with procedural Drei Sky and hemisphere lighting",
          "Split monolithic arena shader into 4 dedicated fragment shaders: courtyard, crossfire, stacks, and monolith",
          "Added matte Graphic Realism palettes and fixed BulletDecals depth occlusion",
        ],
      },
      {
        title: "Fixes & Performance",
        items: [
          "Synced ArenaGeometry and LocalPlayer physics live from useGameStore.mapId",
          "Fixed ReferenceError on maxBoundX in LocalPlayer and guarded camera.updateProjectionMatrix()",
          "Removed per-frame THREE.Color allocation in BulletTracers",
          "Hardened server match-end map-vote fail-safe and reset player stats cleanly",
          "Switched PrimaryCanvas shadows from variance to standard PCF",
        ],
      },
    ],
  },
  {
    version: "v0.2.0",
    date: "Dec 29, 2026",
    tag: "PREVIOUS",
    sections: [
      {
        title: "Weapon Feel & VFX",
        items: [
          "Split dedicated instanced VFX components: FlamethrowerVFX, RailgunVFX (with cyan sparks), FusionRifleVFX (with lime sparks), ShotgunVFX (6-pellet burst), and BulletTracers",
          "Disabled gunshot muzzle flash on Flamethrower, Railgun, and Fusion Rifle",
          "Set recoil to 0 on Fusion Rifle (ARC-5), Railgun (RAIL-01), and Flamethrower (PYRE-01)",
          "Added Destiny-style hold-to-charge firing for Fusion Rifle (550ms) and Railgun (850ms) with live charge bar under the crosshair",
          "Switched local tracers to straight non-raycasted lines locked to the live muzzle anchor",
        ],
      },
      {
        title: "Reticles & Mechanics",
        items: [
          "Added class-specific reticles in CrosshairUI (Shotgun ring, Sniper/Railgun cross, Fusion diamond, Flamethrower arc, Burst 3-tick, Pistol 2-tick, AR/SMG 4-tick)",
          "Synced reload spinner duration directly to each weapon blueprint's reloadTime",
          "Added shotgun 6-pellet cone spread and flamethrower cone spread in server handleShoot",
          "Synced BLUEPRINT_STATS into client firing loop and server handleReload",
          "Fixed pistol crosshair misalignment and switched pointer lock to explicit ref + event",
        ],
      },
      {
        title: "Progression, Auth & Polish",
        items: [
          "Cleared full localStorage/sessionStorage on guest sign-out",
          "Expanded progression.test.ts to cover blueprints, defaults, and mode helpers (17 tests passing)",
        ],
      },
    ],
  },
  {
    version: "v0.1.0",
    date: "Dec 28, 2026",
    tag: "PREVIOUS",
    sections: [
      {
        title: "Weapons & Loadout",
        items: [
          "Added BLUEPRINT_STATS for all 17 weapon blueprints with unique tiered stats",
          "Rebuilt LoadoutPage with 2 active slots and horizontal unlocked primary/secondary strips",
          "Added 3-tone Marathon SVG WeaponIcon component for all 9 weapon categories",
          "Added Rarity / Unlocked / A-Z sorting with asc/desc arrows to ShopPage",
          "Synced blueprintId across server handleShoot and client WeaponViewModel",
        ],
      },
      {
        title: "Gameplay & Combat",
        items: [
          "Added instanced world-space bullet tracers and remote muzzle flashes",
          "Added server-authoritative out-of-combat health regen (20 HP/s after 4s) with red/green 2D vignettes",
          "Added walkable box roof prediction (getFloorHeightAt) and viewmodel depth-clear to stop wall clipping",
          "Added directional scroll lock and wall/player-free spawn clearance",
        ],
      },
      {
        title: "Modes, Maps & Bots",
        items: [
          "Added isTeamMode / isSoloMode helpers in shared",
          "Updated scoreboard & match timer with Blue-left / Red-right layout and map name",
          "Added end-of-match winner banner to MapVoteUI with countdown fail-safe",
          "Gave bots random guest names and split ctp bots into half objective / half gunplay",
          "Removed arena_01 (Test Map) in both dev and prod",
        ],
      },
      {
        title: "UI, Audio & Typography",
        items: [
          "Switched fonts to IBM Plex Mono (main) and Barlow Condensed (display), removed Inter",
          "Renamed HubLayout to AppShell and added persistent looping hubMusic across hub routes",
          "Added global delegated UI click/hover sounds (skipping disabled items) and 24-bar GSAP HubWaveform",
          "Categorized SettingsPage with custom sliders, Master/SFX/Music volume (MUTED at 0%), keybind remapping, Render Scale (0.1-1.0), Neutral/ACES/Reinhard/Cineon tone mapping, and chat toggle",
          "Added RouteErrorPage, /privacy, /terms, favicon.ico, apple-touch-icon.png, and Marathon vector motif shader",
        ],
      },
      {
        title: "Tooling & Tests",
        items: [
          "Expanded npm run lint to cover all 3 workspaces (appClient, appServer, @block-shooter/shared)",
          "Hoisted single drizzle-orm copy to repo root",
          "Expanded progression.test.ts covering blueprints, defaults, and mode helpers (17 tests passing)",
        ],
      },
    ],
  },
];

const ChangelogPage = () => {
  return (
    <AppShell>
      <div className="max-w-3xl flex flex-col gap-6 font-mono">
        <div className="border-b-2 border-white/15 pb-4">
          <h1 className="flex items-center gap-3 text-3xl sm:text-4xl font-extrabold uppercase tracking-wider">
            <Terminal className="w-6 h-6 text-marathon-accent" />
            Changelog
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Version history and recent updates for Block Shooter.
          </p>
        </div>

        {CHANGELOG.map((entry) => (
          <section
            key={entry.version}
            className="bg-black/50 border-4 border-white/15 p-6 flex flex-col gap-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-extrabold uppercase tracking-wider text-white">
                  {entry.version}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest bg-marathon-accent text-black">
                  {entry.tag}
                </span>
              </div>
              <span className="text-xs uppercase tracking-widest text-gray-400 tabular-nums">
                {entry.date}
              </span>
            </div>

            <div className="flex flex-col gap-5">
              {entry.sections.map((sec) => (
                <div key={sec.title} className="flex flex-col gap-2">
                  <h3 className="text-[11px] font-black uppercase tracking-widest text-marathon-accent">
                    {sec.title}
                  </h3>
                  <ul className="flex flex-col gap-1.5 text-xs text-gray-300 leading-relaxed">
                    {sec.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="text-marathon-accent shrink-0"
                        >
                          +
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
};

export default ChangelogPage;
