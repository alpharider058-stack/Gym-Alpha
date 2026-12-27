import { useEffect, useRef, useState } from "react";
import { ArrowUp, Check, Plus, RotateCcw } from "lucide-react";
import {
  sendCoachMessage,
  type CoachContextPayload,
} from "@/services/geminiService";
import type { ChatMessage, ProposedRoutine } from "@/types/gym";
import { createId, triggerHaptic } from "@/utils/format";

interface WearCoachProps {
  messages: ChatMessage[];
  context: CoachContextPayload;
  customApiKey: string;
  onAppendMessage: (msg: ChatMessage) => void;
  onSaveProposedRoutine: (messageId: string, routine: ProposedRoutine) => void;
  onClearChat: () => void;
}

const CHIPS = [
  { label: "Rutina hoy", prompt: "Crear rutina para hoy" },
  { label: "Rezagados", prompt: "Analizar mis músculos rezagados" },
  { label: "Sobrecarga", prompt: "Sugerir sobrecarga progresiva" },
];

export function WearCoach({
  messages,
  context,
  customApiKey,
  onAppendMessage,
  onSaveProposedRoutine,
  onClearChat,
}: WearCoachProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, loading]);

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || loading) return;
    triggerHaptic(8);
    setInput("");

    const userMsg: ChatMessage = {
      id: createId("user"),
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };
    onAppendMessage(userMsg);
    setLoading(true);

    try {
      const res = await sendCoachMessage({
        message: text,
        history: [...messages, userMsg],
        context,
        customApiKey,
      });
      onAppendMessage({
        id: createId("ai"),
        role: "assistant",
        content: res.text,
        timestamp: new Date().toISOString(),
        modelUsed: res.modelUsed,
        usedFallback: res.usedFallback,
        proposedRoutine: res.proposedRoutine,
        routineSaved: false,
      });
    } catch (err) {
      onAppendMessage({
        id: createId("err"),
        role: "assistant",
        content: err instanceof Error ? err.message : "Error al conectar con Gemini.",
        timestamp: new Date().toISOString(),
        error: true,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col px-6 pt-5 pb-14">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between pb-2">
        <span className="text-[14.5px] font-extrabold tracking-[-0.02em] text-white">Coach IA</span>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            onClearChat();
          }}
          aria-label="Reiniciar chat"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#141414] text-[#a1a1aa] active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Messages */}
      <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto py-1">
        {messages.slice(-12).map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[92%] rounded-[18px] px-3 py-2 text-[11.5px] leading-[1.42] whitespace-pre-wrap ${
                  isUser
                    ? "bg-white font-semibold text-black"
                    : msg.error
                      ? "bg-[#231215] text-[#fda4af]"
                      : "bg-[#141414] text-[#f5f5f7]"
                }`}
              >
                {msg.content}
              </div>

              {msg.proposedRoutine && (
                <div className="mt-1.5 w-full rounded-[16px] bg-[#1c1c1e] p-2.5">
                  <p className="truncate text-[11.5px] font-bold text-white">
                    {msg.proposedRoutine.name}
                  </p>
                  <p className="text-[10px] font-medium text-[#8e8e93]">
                    {msg.proposedRoutine.exercises.length} ejercicios
                  </p>
                  <button
                    type="button"
                    disabled={msg.routineSaved}
                    onClick={() =>
                      msg.proposedRoutine &&
                      onSaveProposedRoutine(msg.id, msg.proposedRoutine)
                    }
                    className={`mt-1.5 flex w-full items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-bold active:scale-95 ${
                      msg.routineSaved
                        ? "bg-[#30d158]/20 text-[#30d158]"
                        : "bg-white text-black"
                    }`}
                  >
                    {msg.routineSaved ? (
                      <>
                        <Check className="h-3 w-3" /> Guardada
                      </>
                    ) : (
                      <>
                        <Plus className="h-3 w-3" /> Guardar rutina
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <p className="px-1 text-[11px] font-medium text-[#8e8e93]">Pensando…</p>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick chips + compact input */}
      <div className="mt-1.5 shrink-0 space-y-1.5">
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {CHIPS.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => void send(c.prompt)}
              className="shrink-0 rounded-full bg-[#141414] px-2.5 py-1 text-[10.5px] font-semibold text-[#e5e5ea] active:scale-95"
            >
              {c.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="flex items-center gap-1.5 rounded-full bg-[#141414] py-1 pl-3 pr-1"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregunta…"
            className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#8e8e93]"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Enviar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-black disabled:bg-[#1c1c1e] disabled:text-[#8e8e93]"
          >
            <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.4} />
          </button>
        </form>
      </div>
    </div>
  );
}
