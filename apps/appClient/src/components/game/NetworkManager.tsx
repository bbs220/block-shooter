import { useEffect } from "react";
import { io } from "socket.io-client";
import {
  pushRemoteSnapshots,
  useGameStore,
  type SelfState,
} from "../../stores/useGameStore";

const NetworkManager = () => {
  const { setChannel, setLocalId, setIsConnected, setPing, setPlayers } =
    useGameStore();

  useEffect(() => {
    const isProd = import.meta.env.PROD;

    // in production undefined forces socket to connect to the window origin
    // in development it connects to the local server port
    const socketUrl = isProd ? undefined : "http://localhost:9208";

    const params = new URLSearchParams(window.location.search);
    const room = params.get("room")?.trim().toUpperCase() || "GLOBAL";
    const mode = params.get("mode")?.trim() || undefined;

    // initialize websocket only socket connection with auth cookies
    const socket = io(socketUrl, {
      transports: ["websocket"],
      withCredentials: true,
      query: mode ? { room, mode } : { room },
    });

    socket.on("connect_error", (error) => {
      console.error("connection error", error);
    });

    socket.on("connect", () => {
      console.log(
        `connected to server ${isProd ? "in production" : "at " + socketUrl}!`,
      );

      // mark connection as active
      setIsConnected(true);

      // store local client id and channel globally
      if (socket.id) {
        setLocalId(socket.id);
        setChannel(socket);
      }
    });

    // mark connection as inactive
    socket.on("disconnect", () => {
      setIsConnected(false);
    });

    // request acknowledgment from server to measure round trip time
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        const start = Date.now();

        socket.emit("ping", () => {
          const latency = Date.now() - start;
          setPing(latency);
        });
      }
    }, 1000);

    // update store with authoritative server state
    socket.on("state", (data) => {
      const { players, t: serverTime, ...matchInfo } = data;
      void serverTime;

      pushRemoteSnapshots(players, performance.now());

      // sync using separate store setters and clear stale mapVote when omitted
      useGameStore.getState().setPlayers(players);
      useGameStore.getState().updateMatchData({
        ...matchInfo,
        mapVote: matchInfo.mapVote ?? {
          active: false,
          options: ["courtyard", "crossfire"],
          counts: {},
          timeRemaining: 0,
        },
      });
    });

    socket.on("self_state", (selfState: SelfState) => {
      useGameStore.getState().setSelfState(selfState);
    });

    socket.on("rtt_ping", (callback?: () => void) => {
      if (typeof callback === "function") {
        callback();
      }
    });

    socket.on("kill_feed", (data) => {
      useGameStore.getState().addKillEvent({
        ...data,
        timestamp: Date.now(),
      });
    });

    socket.on("match_reset", () => {
      useGameStore.getState().clearKillFeed();
    });

    socket.on("server_full", (data: { maxPlayers: number }) => {
      console.warn(`server full max players ${data.maxPlayers}`);
    });

    return () => {
      // clear interval before disconnecting
      clearInterval(pingInterval);

      // catch strict mode unmounts before connection is ready
      try {
        socket.disconnect();
      } catch (err) {
        console.warn("socket cleanup bypassed during strict mode remount", err);
      }
    };
  }, [setPlayers, setLocalId, setChannel, setIsConnected, setPing]);

  return null;
};

export default NetworkManager;
