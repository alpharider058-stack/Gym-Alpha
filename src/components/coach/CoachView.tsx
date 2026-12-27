import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowUp,
  Check,
  Dumbbell,
  Plus,
  RotateCcw,
  Target,
  TrendingUp,
} from "lucide-react";
import { MUSCLES } from "@/data/muscles";
import type { VisualViewportState } from "@/hooks/useVisualViewport";
import {
  sendCoachMessage,
  type CoachContextPayload,
} from "@/services/geminiService";
import type { ChatMessage, ProposedRoutine } from "@/types/gym";
import { createId, triggerHaptic } from "@/utils/format";

interface CoachViewProps {
  messages: ChatMessage[];
  context: CoachContextPayload;
  customApiKey: string;
  isActive?: boolean;
  viewport: VisualViewportState;
  onAppendMessage: (msg: ChatMessage) => void;
  onSaveProposedRoutine: (messageId: string, routine: ProposedRoutine) => void;
  onClearChat: () => void;
}

const SUGGESTION_CARDS = [
  {
    label: "Rutina de hoy",
    desc: "Sesión adaptada a tu recuperación",
    prompt: "Créame una rutina óptima para entrenar hoy basada en mi historial y músculos descansados.",
    Icon: Dumbbell,
    accent: "#f59e0b",
  },
  {
    label: "Músculos rezagados",
    desc: "Qué priorizar para subir rango",
    prompt: "Analiza mis músculos rezagados y dime exactamente qué priorizar esta semana.",
    Icon: Target,
    accent: "#e11d48",
  },
  {
    label: "Sobrecarga",
    desc: "Próximos pesos y repeticiones",
    prompt: "Sugiéreme un plan de sobrecarga progresiva para mis ejercicios principales.",
    Icon: TrendingUp,
    accent: "#94a3b8",
  },
  {
    label: "Ajustar fatiga",
    desc: "Descarga o intensidad óptima",
    prompt: "Revisa mi volumen reciente y dime si debería apretar o hacer descarga esta semana.",
    Icon: Activity,
    accent: "#b45309",
  },
] as const;

export function CoachView({
  messages,
  context,
  customApiKey,
  isActive = true,
  viewport,
  onAppendMessage,
  onSaveProposedRoutine,
  onClearChat,
}: CoachViewProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Scroll ONLY the internal messages container — never call scrollIntoView (which shifts iOS window/TabBar!)
  useEffect(() => {
    if (!isActive) return;
    const container = messagesScrollRef.current;
    if (!container) return;
    const raf = window.requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [messages.length, loading, isActive]);

  // Keep latest message visible when virtual keyboard resizes the container
  useEffect(() => {
    if (!isActive || !viewport.isKeyboardOpen) return;
    const container = messagesScrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [viewport.height, viewport.isKeyboardOpen, isActive]);

  const submitPrompt = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    triggerHaptic(8);
    setInput("");
    inputRef.current?.blur();

    const userMsg: ChatMessage = {
      id: createId("user"),
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };
    onAppendMessage(userMsg);
    setLoading(true);

    try {
      const response = await sendCoachMessage({
        message: text,
        history: [...messages, userMsg],
        context,
        customApiKey,
      });

      onAppendMessage({
        id: createId("ai"),
        role: "assistant",
        content: response.text,
        timestamp: new Date().toISOString(),
        modelUsed: response.modelUsed,
        usedFallback: response.usedFallback,
        proposedRoutine: response.proposedRoutine,
        routineSaved: false,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo conectar con Gemini. Revisa tu conexión o API Key.";
      onAppendMessage({
        id: createId("err"),
        role: "assistant",
        content: msg,
        timestamp: new Date().toISOString(),
        error: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const showSuggestionGrid = messages.length <= 2 && !loading;

  return (
    <div
      className="fixed inset-x-0 top-0 mx-auto flex w-full max-w-[440px] flex-col overflow-hidden bg-black md:border-x md:border-white/[0.06]"
      style={
        viewport.height > 0
          ? {
              height: `${viewport.height}px`,
              transform:
                viewport.offsetTop > 0
                  ? `translate3d(0, ${viewport.offsetTop}px, 0)`
                  : undefined,
            }
          : { height: "100dvh" }
      }
    >
      {/* Header — clean borderless editorial rhythm */}
      <header className="flex shrink-0 items-center justify-between px-4 pt-safe pb-3">
        <div className="px-0.5">
          <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.03em] text-white">
            Coach IA
          </h1>
          <p className="mt-0.5 tabular-nums text-[12.5px] font-medium text-[#8e8e93]">
            {context.routines.length} rutinas · {context.recentWorkouts.length} sesiones analizadas
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            onClearChat();
          }}
          aria-label="Reiniciar conversación"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141414] text-[#a1a1aa] transition-colors active:scale-95 hover:bg-[#1c1c1e] hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </header>

      {/* Messages area */}
      <div
        ref={messagesScrollRef}
        className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain touch-pan-y px-4 py-3"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <div className="space-y-3.5">
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[86%] rounded-[20px] px-4 py-3 text-[14.5px] leading-[1.52] whitespace-pre-wrap ${
                      isUser
                        ? "bg-white font-semibold text-black"
                        : msg.error
                          ? "bg-[#231215] text-[#fda4af]"
                          : "bg-[#141414] text-[#f5f5f7]"
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Inline Routine Proposal Card */}
                  {msg.proposedRoutine && (
                    <div className="mt-2.5 w-full max-w-[92%] rounded-[20px] bg-[#1c1c1e] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#a1a1aa]">
                            Propuesta de rutina
                          </p>
                          <h3 className="mt-0.5 text-[17px] font-bold tracking-[-0.02em] text-white">
                            {msg.proposedRoutine.name}
                          </h3>
                          {msg.proposedRoutine.description && (
                            <p className="mt-0.5 text-[12.5px] font-medium text-[#a1a1aa]">
                              {msg.proposedRoutine.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <ul className="mt-3 divide-y divide-white/[0.06]">
                        {msg.proposedRoutine.exercises.map((ex, i) => (
                          <li
                            key={`${ex.name}-${i}`}
                            className="flex items-center justify-between gap-3 py-2 text-[13px]"
                          >
                            <span className="truncate font-medium text-[#f5f5f7]">
                              {ex.name}
                              <span className="ml-1.5 text-[11.5px] font-medium text-[#8e8e93]">
                                {MUSCLES[ex.primaryMuscle]?.shortName}
                              </span>
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums text-[#a1a1aa]">
                              {ex.sets} × {ex.reps}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <button
                        type="button"
                        disabled={msg.routineSaved}
                        onClick={() =>
                          msg.proposedRoutine &&
                          onSaveProposedRoutine(msg.id, msg.proposedRoutine)
                        }
                        className={`mt-3.5 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-bold transition-transform active:scale-[0.98] ${
                          msg.routineSaved
                            ? "bg-[#30d158]/15 text-[#30d158]"
                            : "bg-white text-black"
                        }`}
                      >
                        {msg.routineSaved ? (
                          <>
                            <Check className="h-4 w-4" strokeWidth={2.5} />
                            Guardada en Mis Rutinas
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4" strokeWidth={2.2} />
                            Guardar en Mis Rutinas
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Subtle model indicator */}
                  {!isUser && msg.modelUsed && (
                    <span className="mt-1 px-1.5 text-[10.5px] font-medium text-[#8e8e93]">
                      {msg.modelUsed === "gemini-3.5-flash-lite"
                        ? msg.usedFallback
                          ? "Flash-Lite (fallback)"
                          : "Gemini 3.5 Flash-Lite"
                        : msg.usedFallback
                          ? "Gemini Helium (fallback)"
                          : "Gemini Helium"}
                    </span>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 px-1 py-2 text-[13px] font-medium text-[#8e8e93]"
              role="status"
              aria-live="polite"
            >
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#a1a1aa]" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#a1a1aa] [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#a1a1aa] [animation-delay:300ms]" />
              </span>
              Pensando…
            </motion.div>
          )}
        </div>

        {/* Balanced suggestion cards anchored cleanly at bottom when chat is short */}
        {showSuggestionGrid && !viewport.isKeyboardOpen && (
          <section
            aria-label="Sugerencias rápidas"
            className="mt-6 space-y-2.5 pt-2"
          >
            <p className="px-0.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8e8e93]">
              Sugerencias rápidas
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {SUGGESTION_CARDS.map(({ label, desc, prompt, Icon, accent }) => (
                <button
                  key={label}
                  type="button"
                  disabled={loading}
                  onClick={() => void submitPrompt(prompt)}
                  className="flex flex-col items-start gap-2.5 rounded-[18px] bg-[#141414] p-3.5 text-left transition-colors active:scale-[0.98] hover:bg-[#1c1c1e] disabled:opacity-45"
                >
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${accent}20`, color: accent }}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.9} />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold leading-tight tracking-[-0.015em] text-white">
                      {label}
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-medium leading-snug text-[#8e8e93]">
                      {desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Quick Action Chips + Input Composer — docks flush above keyboard when open, above TabBar when closed */}
      <div
        className={`shrink-0 space-y-2.5 bg-black px-4 pt-2 ${
          viewport.isKeyboardOpen
            ? "pb-2.5"
            : "pb-[calc(5.6rem+env(safe-area-inset-bottom))]"
        }`}
      >
        {!showSuggestionGrid && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {SUGGESTION_CARDS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={loading}
                onClick={() => void submitPrompt(chip.prompt)}
                className="shrink-0 whitespace-nowrap rounded-full bg-[#141414] px-3 py-1.5 text-[11.5px] font-semibold text-[#d4d4d8] transition-colors active:scale-95 hover:bg-[#1c1c1e] hover:text-white disabled:opacity-45"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitPrompt(input);
          }}
          className="flex items-center gap-2 rounded-full bg-[#141414] py-1.5 pr-1.5 pl-4"
          style={{ boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.06)" }}
        >
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="send"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregunta a tu entrenador…"
            aria-label="Mensaje para Coach IA"
            disabled={loading}
            className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-white outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length === 0}
            aria-label="Enviar mensaje"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform active:scale-95 disabled:bg-[#1c1c1e] disabled:text-[#8e8e93]"
          >
            <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.4} />
          </button>
        </form>
      </div>
    </div>
  );
}
