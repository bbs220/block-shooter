# 🔫 Block Shooter
[![deploy pipeline](https://github.com/bbs220/project_block_shooter/actions/workflows/deploy.yaml/badge.svg)](https://github.com/bbs220/project_block_shooter/actions/workflows/deploy.yaml)
## Play it [here](https://project-block-shooter.onrender.com/)!

A low-poly, 8-player multiplayer arena FPS built with React Three Fiber and a server-authoritative Node.js backend.

## 📦 Monorepo Architecture & Structure

This project is organized as an **npm workspaces** monorepo:

```text
project_block_shooter/
├── apps/
│   ├── appClient/          # React 19 + R3F 3D frontend client (Vite)
│   └── appServer/          # Node.js + Express 5 + Socket.IO + Rapier server
├── packages/
│   └── shared/             # @block-shooter/shared (Single Source of Truth)
├── .github/workflows/      # Automated CI/CD Docker build & deploy pipeline
└── Dockerfile              # Production container build
```

## ⚖️ Shared Package: Single Source of Truth

The `@block-shooter/shared` package keeps client and server aligned:

- **Weapons (`weapons.ts`)**: Shared stats (`damage`, `fireRate`, `magSize`, `reloadTime`, `range`, `mode`, `moveSpeedMultiplier`, `recoil`, `aimPenalty`), categories (`WEAPON_CATEGORIES`), and slots (`primary` / `secondary`).
  - Active loadout: `KILN-4` (`assaultRifle`, primary) and `SLAB-9` (`pistol`, secondary) with directional scroll-only switching (scroll up = primary, scroll down = secondary).
  - Unlockable (planned): `PULSE-3` (`burstRifle`).
- **Physics & Gameplay Constants (`appConstants.ts`)**: Gravity, player capsule dimensions, eye offset, walk/sprint speeds, jump force, and TDM score limits.
- **Map Geometry (`maps.ts`)**: Shared arena dimensions consumed by both server Rapier colliders and client Three.js meshes.
- **Rooms (`roomTypes.ts`)**: Shared room codes, region list, limits (`MAX_PLAYERS = 8`, `MAX_ROOMS = 32`), and summary types.
- **Progression & Career (`careerTypes.ts`, `progression.ts`)**: Shared XP rules, level curve, combat milestones, and leaderboard types.
- **Settings & Routes (`playerSettings.ts`)**: Shared `CLIENT_ROUTES`, `PlayerSettings`, and validation limits.

## 🛠️ Technical Stack

### Client
| Tool | Description |
| :--- | :--- |
| **Framework** | React 19, React Router v7 |
| **3D Engine** | React Three Fiber (R3F), `@react-three/drei`, Three.js |
| **Typography** | `@fontsource/inter` (self-hosted WOFF2) |
| **State** | Zustand |
| **Styling** | Tailwind CSS v4 (brutalist dark monospace UI) |
| **Utilities** | `lucide-react`, `use-sound`, `gsap` |

### Server
| Tool | Description |
| :--- | :--- |
| **Networking** | Socket.IO (WebSocket-only transport) |
| **Physics** | `@dimforge/rapier3d-compat` (headless WASM engine) |
| **Database & ORM** | Neon Postgres (`pg`), Drizzle ORM |
| **Auth** | Better Auth (email/password + anonymous guest play, proxy IP rate limiting) |
| **Framework** | Express 5 (compression, CSP, static SPA serving, REST API) |
| **Logging** | Pino, Pino-Pretty |
| **Runtime** | Node.js 24 with TypeScript (`tsx` / `tsup`) |

## ✨ Features & Routes

- `/` — Hero landing page, `Play as Guest` CTA, live features, and roadmap.
- `/play` — 8-player server-authoritative TDM match with client prediction, lag compensation, 30Hz snapshots, directional scroll weapon switching, and minimal `PauseMenu`.
- `/lobbies` — Public lobby directory, 6-character room codes, and custom public/private room creation (auto-deletes empty custom rooms on disconnect).
- `/settings` — Persistent callsign, sensitivity, FOV, volume, controls HUD toggle, crosshair color, and account deletion.
- `/career` *(account required)* — Lifetime stats, weapon breakdown, match history, XP level bar, and combat milestones.
- `/leaderboards` *(account required)* — Global rankings cached with a 30s TTL.
- `/range` *(account required)* — Client-side firing range with horizontal shooting bay, real 3D weapon viewmodel, static/moving targets, and live accuracy stats.

## 🔐 Environment Variables (`apps/appServer/.env`)

| Variable | Description |
| :--- | :--- |
| `PORT` | Server port (default `9208`) |
| `NODE_ENV` | `development` or `production` |
| `NEON_DB_KEY` | Neon Postgres connection string (`sslmode=verify-full` normalized automatically) |
| `BETTER_AUTH_SECRET` | Random secret required in production |
| `BETTER_AUTH_URL` | Public server URL (e.g. `https://project-block-shooter.onrender.com`) |

## 🐳 Docker & Deployment

- **Base Image**: `node:24-slim` with `ENV NODE_ENV=production`.
- **Single Port**: Express serves both `appClient/dist` and Socket.IO WebSockets on `PORT` (`9208` default).
- **CI/CD**: Merges to `main` trigger GitHub Actions to build and push the Docker image to `ghcr.io` and notify Render.

## 🚀 Getting Started

1. **Install dependencies**: `npm install`
2. **Configure env**: add `NEON_DB_KEY` (and `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL` in production) to `apps/appServer/.env`
3. **Run dev**: `npm run dev`
4. **Build**: `npm run build`
