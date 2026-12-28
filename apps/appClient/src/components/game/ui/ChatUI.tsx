import { useEffect, useRef, useState, type FormEvent } from "react";
import { Volume2, VolumeX } from "lucide-react";
import {
  CHAT_LIMITS,
  type ChatChannel,
  type ChatMessage,
} from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";

const ChatUI = () => {
  const channel = useGameStore((s) => s.channel);
  const inputRef = useRef<HTMLInputElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [activeChannel, setActiveChannel] = useState<ChatChannel>("match");
  const [muted, setMuted] = useState(false);
  const [chatVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem("block_shooter_show_chat") !== "false";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!channel) return;
    const onMessage = (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-7), msg]);
    };
    channel.on("chat_message", onMessage);
    return () => {
      channel.off("chat_message", onMessage);
    };
  }, [channel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      const isTyping =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement;

      if (!isTyping && e.key.toLowerCase() === "t") {
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        inputRef.current?.focus();
      } else if (active === inputRef.current && e.key === "Escape") {
        inputRef.current?.blur();
      } else if (active === inputRef.current && e.key === "Tab") {
        e.preventDefault();
        setActiveChannel((prev) => (prev === "match" ? "team" : "match"));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !channel) return;
    channel.emit("chat_message", { text, channel: activeChannel });
    setDraft("");
    inputRef.current?.blur();
  };

  if (!chatVisible) return null;

  return (
    <div className="fixed left-4 top-3/4 -translate-y-1/2 z-30 w-72 flex flex-col gap-1 font-mono text-xs pointer-events-auto">
      <div className="flex items-center justify-between bg-black/50 border-2 border-white/15 px-2 py-1">
        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
          Chat [T] / [Tab]
        </span>
        <button
          type="button"
          onClick={() => setMuted((v) => !v)}
          aria-label={muted ? "Unmute chat" : "Mute chat"}
          className="text-gray-400 hover:text-white cursor-pointer"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {!muted && messages.length > 0 && (
        <div className="bg-black/50 border-2 border-white/15 p-2 flex flex-col gap-1 max-h-32 overflow-y-auto pointer-events-none">
          {messages.map((m) => {
            const isTeam = m.channel === "team";
            return (
              <div key={m.id} className="leading-snug wrap-break-word">
                <span
                  className={`font-black uppercase text-[10px] mr-1 ${
                    isTeam ? "text-blue-400" : "text-orange-400"
                  }`}
                >
                  [{isTeam ? "Team" : "Match"}]
                </span>
                <span className="font-bold text-white mr-1">{m.senderName}:</span>
                <span className="text-gray-200">{m.text}</span>
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex">
        <button
          type="button"
          onClick={() =>
            setActiveChannel((prev) => (prev === "match" ? "team" : "match"))
          }
          className={`px-2 py-1.5 border-2 border-r-0 text-[10px] font-black uppercase tracking-widest cursor-pointer ${
            activeChannel === "team"
              ? "border-blue-400/60 bg-blue-500/20 text-blue-300"
              : "border-orange-400/60 bg-orange-500/20 text-orange-300"
          }`}
        >
          {activeChannel === "team" ? "Team" : "Match"}
        </button>
        <label htmlFor="match-chat-input" className="sr-only">
          Send chat message
        </label>
        <input
          ref={inputRef}
          id="match-chat-input"
          type="text"
          maxLength={CHAT_LIMITS.MAX_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Press T to chat..."
          className="flex-1 px-2 py-1.5 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
        />
      </form>
    </div>
  );
};

export default ChatUI;
