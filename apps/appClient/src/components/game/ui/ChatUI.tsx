import { useEffect, useState, type FormEvent } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { CHAT_LIMITS, type ChatMessage } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";

const ChatUI = () => {
  const channel = useGameStore((s) => s.channel);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [muted, setMuted] = useState(false);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !channel) return;
    channel.emit("chat_message", text);
    setDraft("");
  };

  return (
    <div className="fixed bottom-4 left-4 z-30 w-72 flex flex-col gap-1 font-mono text-xs pointer-events-auto">
      <div className="flex items-center justify-between bg-black/50 border-2 border-white/15 px-2 py-1">
        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
          Match Chat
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
          {messages.map((m) => (
            <div key={m.id} className="leading-snug wrap-break-word">
              <span className="font-bold text-white mr-1">{m.senderName}:</span>
              <span className="text-gray-300">{m.text}</span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex">
        <label htmlFor="match-chat-input" className="sr-only">
          Send chat message
        </label>
        <input
          id="match-chat-input"
          type="text"
          maxLength={CHAT_LIMITS.MAX_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Say something..."
          className="flex-1 px-2 py-1.5 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
        />
      </form>
    </div>
  );
};

export default ChatUI;
