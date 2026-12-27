import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Bot, Globe, Lock, MapPin, Plus, RefreshCw, Swords } from "lucide-react";
import {
  GAME_MODE_IDS,
  GAME_MODES,
  MAPS,
  PROD_MAP_IDS,
  ROOM_LIMITS,
  ROOM_REGIONS,
  type GameMode,
  type RoomRegion,
  type RoomSummary,
} from "@block-shooter/shared";
import HubLayout from "../layout/HubLayout";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";
const availableMapIds: string[] = [...PROD_MAP_IDS];

const LobbiesPage = () => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [joinCode, setJoinCode] = useState("");
  const [roomName, setRoomName] = useState("Custom Scrim");
  const [mapId, setMapId] = useState<string>(availableMapIds[0]);
  const [mode, setMode] = useState<GameMode>("tdm");
  const [region, setRegion] = useState<RoomRegion>("global");
  const [bots, setBots] = useState<number>(0);
  const [isPrivate, setIsPrivate] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${apiBase}/api/rooms`);
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as { rooms: RoomSummary[] };
      setRooms(data.rooms);
    } catch {
      setError("Failed to load lobbies");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`${apiBase}/api/rooms`)
      .then((res) => {
        if (!res.ok) throw new Error("failed");
        return res.json() as Promise<{ rooms: RoomSummary[] }>;
      })
      .then((data) => {
        if (!cancelled) {
          setError("");
          setRooms(data.rooms);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load lobbies");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    setError("");
    try {
      const res = await fetch(`${apiBase}/api/rooms/${encodeURIComponent(cleaned)}`);
      if (!res.ok) {
        setError(`Room ${cleaned} not found`);
        return;
      }
      navigate(`/play?room=${encodeURIComponent(cleaned)}`);
    } catch {
      setError("Failed to check room code");
    }
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    const finalName = roomName.trim() || "Custom Scrim";
    setCreating(true);
    setError("");
    try {
      const res = await fetch(`${apiBase}/api/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: finalName,
          isPrivate,
          region,
          mapId,
          mode,
          bots,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "Failed to create room");
        return;
      }
      const data = (await res.json()) as { room: RoomSummary };
      navigate(`/play?room=${encodeURIComponent(data.room.code)}`);
    } catch {
      setError("Failed to create room");
    } finally {
      setCreating(false);
    }
  };

  return (
    <HubLayout>
      <div className="flex flex-col gap-6 font-mono">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
              Lobbies
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              Join a public room, enter a room code, or host a custom lobby.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadRooms()}
            className="flex items-center gap-2 px-3 py-2 bg-black/60 border-2 border-white/20 text-xs font-black uppercase tracking-widest text-gray-200 hover:border-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        <p role="alert" className="min-h-4 text-xs font-bold text-red-400">
          {error}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <form
            onSubmit={handleJoinByCode}
            className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-3"
          >
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-300">
              Join By Code
            </h2>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="lobby-join-code"
                className="text-[10px] font-black uppercase tracking-widest text-gray-400"
              >
                Room Code
              </label>
              <input
                id="lobby-join-code"
                type="text"
                maxLength={ROOM_LIMITS.CODE_LENGTH}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="GLOBAL"
                className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-sm uppercase tracking-widest focus:border-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="mt-auto w-full py-2.5 bg-white text-black hover:bg-gray-200 text-xs font-black uppercase tracking-widest transition-colors cursor-pointer"
            >
              Join Room
            </button>
          </form>

          <form
            onSubmit={handleCreateRoom}
            className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-3"
          >
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-300">
              Create Custom Room
            </h2>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="lobby-room-name"
                className="text-[10px] font-black uppercase tracking-widest text-gray-400"
              >
                Room Name
              </label>
              <input
                id="lobby-room-name"
                type="text"
                required
                minLength={ROOM_LIMITS.NAME_MIN}
                maxLength={ROOM_LIMITS.NAME_MAX}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Custom Scrim"
                className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-sm focus:border-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="lobby-map"
                  className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400"
                >
                  <MapPin className="w-3 h-3 text-marathon-accent" />
                  Map
                </label>
                <select
                  id="lobby-map"
                  value={mapId}
                  onChange={(e) => setMapId(e.target.value)}
                  className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs uppercase tracking-widest focus:border-white focus:outline-none"
                >
                  {availableMapIds.map((id) => (
                    <option key={id} value={id}>
                      {MAPS[id]?.name || id}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="lobby-mode"
                  className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400"
                >
                  <Swords className="w-3 h-3 text-marathon-accent" />
                  Mode
                </label>
                <select
                  id="lobby-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as GameMode)}
                  className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs uppercase tracking-widest focus:border-white focus:outline-none"
                >
                  {GAME_MODE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {GAME_MODES[id].name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="lobby-region"
                  className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400"
                >
                  <Globe className="w-3 h-3 text-marathon-accent" />
                  Region
                </label>
                <select
                  id="lobby-region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value as RoomRegion)}
                  className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs uppercase tracking-widest focus:border-white focus:outline-none"
                >
                  {ROOM_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="lobby-bots"
                  className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400"
                >
                  <Bot className="w-3 h-3 text-marathon-accent" />
                  Bots
                </label>
                <select
                  id="lobby-bots"
                  value={bots}
                  onChange={(e) => setBots(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs uppercase tracking-widest focus:border-white focus:outline-none"
                >
                  {Array.from({ length: ROOM_LIMITS.MAX_BOTS + 1 }, (_, n) => (
                    <option key={n} value={n}>
                      {n === 0 ? "No Bots" : `${n} ${n === 1 ? "Bot" : "Bots"}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-full flex flex-col gap-1 justify-end">
                <button
                  type="button"
                  onClick={() => setIsPrivate((v) => !v)}
                  aria-pressed={isPrivate}
                  className="w-full h-full flex items-center justify-center gap-2 px-3 py-2 bg-black/60 border-2 border-white/20 text-xs font-black uppercase tracking-widest text-gray-200 hover:border-white transition-colors cursor-pointer"
                >
                  {isPrivate ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      Private
                    </>
                  ) : (
                    <>
                      <Globe className="w-3.5 h-3.5" />
                      Public
                    </>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="mt-auto flex items-center justify-center gap-2 w-full py-2.5 bg-white text-black hover:bg-gray-200 text-xs font-black uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {creating ? "Creating..." : "Create Room"}
            </button>
          </form>
        </div>

        <section className="bg-black/40 border-4 border-white/15 overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-white/5 text-gray-400 uppercase tracking-widest border-b-2 border-white/15">
              <tr>
                <th scope="col" className="px-4 py-3">Code</th>
                <th scope="col" className="px-4 py-3">Room</th>
                <th scope="col" className="px-4 py-3">Map</th>
                <th scope="col" className="px-4 py-3">Region</th>
                <th scope="col" className="px-4 py-3">Mode</th>
                <th scope="col" className="px-4 py-3 text-right">Players</th>
                <th scope="col" className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Loading lobbies...
                  </td>
                </tr>
              ) : rooms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No public lobbies open.
                  </td>
                </tr>
              ) : (
                rooms.map((room) => (
                  <tr
                    key={room.code}
                    className="border-t border-white/10 hover:bg-white/5"
                  >
                    <td className="px-4 py-3 font-black tracking-widest text-white">
                      {room.code}
                    </td>
                    <td className="px-4 py-3 text-gray-200">{room.name}</td>
                    <td className="px-4 py-3 text-gray-300">
                      {MAPS[room.mapId]?.name || room.mapId}
                    </td>
                    <td className="px-4 py-3 uppercase text-gray-400">
                      {room.region}
                    </td>
                    <td className="px-4 py-3 uppercase text-gray-400">
                      {GAME_MODES[room.mode]?.name || room.mode}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-200">
                      {room.playerCount} / {room.maxPlayers}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/play?room=${encodeURIComponent(room.code)}`)
                        }
                        className="px-3 py-1 bg-white text-black hover:bg-gray-200 text-[10px] font-black uppercase tracking-widest cursor-pointer"
                      >
                        Join
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>
    </HubLayout>
  );
};

export default LobbiesPage;
