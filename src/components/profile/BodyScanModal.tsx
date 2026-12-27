import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  CheckCircle2,
  Compass,
  RotateCcw,
  Scan,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import {
  analyzePhysiqueScan,
  type PhysiqueScanReport,
} from "@/services/geminiService";
import type { MuscleId, MuscleStatus, UserProfile } from "@/types/gym";
import { compressImageToDataUrl, triggerHaptic } from "@/utils/format";

interface BodyScanModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  muscleStatuses: Record<MuscleId, MuscleStatus>;
  customApiKey: string;
}

const SCAN_STEPS = [
  "Detectando proporciones y postura…",
  "Evaluando simetría bilateral…",
  "Cruzando con tus rangos musculares…",
  "Redactando plan de 30 días…",
];

function SymmetryRing({ score }: { score: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div className="relative flex h-[86px] w-[86px] shrink-0 items-center justify-center">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 86 86" aria-hidden="true">
        <circle
          cx="43"
          cy="43"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth="6"
        />
        <motion.circle
          cx="43"
          cy="43"
          r={radius}
          fill="none"
          stroke="#30d158"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular-nums text-[22px] font-bold leading-none text-[#f5f5f7]">
          {score}
        </span>
        <span className="mt-0.5 text-[9.5px] font-medium text-[#8e8e93]">Simetría</span>
      </div>
    </div>
  );
}

/** Reticle corner brackets around the photo frame during scan */
function ScanReticle({ active }: { active: boolean }) {
  const color = active ? "#30d158" : "rgba(255,255,255,0.35)";
  return (
    <div className="pointer-events-none absolute inset-3" aria-hidden="true">
      <motion.span
        animate={active ? { opacity: [0.6, 1, 0.6], scale: [1, 1.04, 1] } : { opacity: 0.7 }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-0 left-0 h-6 w-6 rounded-tl-lg border-t-2 border-l-2"
        style={{ borderColor: color }}
      />
      <motion.span
        animate={active ? { opacity: [0.6, 1, 0.6], scale: [1, 1.04, 1] } : { opacity: 0.7 }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-0 right-0 h-6 w-6 rounded-tr-lg border-t-2 border-r-2"
        style={{ borderColor: color }}
      />
      <motion.span
        animate={active ? { opacity: [0.6, 1, 0.6], scale: [1, 1.04, 1] } : { opacity: 0.7 }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-lg border-b-2 border-l-2"
        style={{ borderColor: color }}
      />
      <motion.span
        animate={active ? { opacity: [0.6, 1, 0.6], scale: [1, 1.04, 1] } : { opacity: 0.7 }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-0 right-0 h-6 w-6 rounded-br-lg border-b-2 border-r-2"
        style={{ borderColor: color }}
      />
    </div>
  );
}

export function BodyScanModal({
  open,
  onClose,
  profile,
  muscleStatuses,
  customApiKey,
}: BodyScanModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [report, setReport] = useState<PhysiqueScanReport | null>(null);
  const [modelUsed, setModelUsed] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!loading) {
      setStepIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % SCAN_STEPS.length);
    }, 1850);
    return () => window.clearInterval(id);
  }, [loading]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setReport(null);
    try {
      const compressed = await compressImageToDataUrl(file, 960, 0.8);
      setPreviewUrl(compressed);
      triggerHaptic(8);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la foto.");
    }
  };

  const handleAnalyze = async () => {
    if (!previewUrl || loading) return;
    triggerHaptic(12);
    setLoading(true);
    setError(null);
    try {
      const res = await analyzePhysiqueScan({
        dataUrl: previewUrl,
        profile,
        muscleStatuses,
        customApiKey,
      });
      setReport(res.report);
      setModelUsed(res.modelUsed);
      triggerHaptic(22);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo completar el análisis. Revisa tu conexión.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    triggerHaptic(6);
    setPreviewUrl(null);
    setReport(null);
    setError(null);
    setLoading(false);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Escaneo IA"
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.85 }}
          className="fixed inset-0 z-[70] mx-auto flex w-full max-w-[440px] flex-col bg-black text-[#f5f5f7]"
        >
          {/* Top Bar */}
          <header className="flex shrink-0 items-center justify-between border-b border-white/[0.06] px-5 pt-[max(0.95rem,env(safe-area-inset-top))] pb-3.5">
            <div>
              <h1 className="text-[20px] font-bold tracking-[-0.02em] text-white">
                Escaneo IA
              </h1>
              <p className="text-[12px] font-medium text-[#8e8e93]">
                Análisis visual de simetría y proporciones
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar escaneo"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141414] text-[#a1a1aa] active:scale-95 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          {/* Main scrollable body */}
          <main
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-5"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            {/* STATE 1: Upload prompt */}
            {!previewUrl && !report && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-5"
              >
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="relative flex h-[320px] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[26px] border border-dashed border-white/15 bg-[#0e0e11] text-[#a1a1aa] transition-colors active:bg-white/[0.04] hover:border-white/25 hover:text-[#f5f5f7]"
                >
                  <ScanReticle active={false} />
                  <motion.div
                    animate={{ scale: [1, 1.06, 1] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.07] text-[#f5f5f7]"
                  >
                    <Scan className="h-7 w-7" strokeWidth={1.6} />
                  </motion.div>
                  <div className="text-center">
                    <p className="text-[16px] font-semibold text-[#f5f5f7]">
                      Seleccionar o hacer foto
                    </p>
                    <p className="mt-1 text-[13px] text-[#8e8e93]">
                      Vista frontal o trasera con buena luz
                    </p>
                  </div>
                </button>

                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: "Luz uniforme", sub: "Sin contraluz" },
                    { label: "Cuerpo recto", sub: "Postura natural" },
                    { label: "100% privado", sub: "No se almacena" },
                  ].map((tip) => (
                  <div
                    key={tip.label}
                    className="rounded-[16px] bg-[#141414] px-2.5 py-3"
                  >
                      <p className="text-[12px] font-medium text-[#e8e8ec]">{tip.label}</p>
                      <p className="mt-0.5 text-[10.5px] text-[#8e8e93]">{tip.sub}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* STATE 2: Preview / Live Laser Scanning Animation */}
            {previewUrl && !report && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-4"
              >
                <div className="relative overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#0a0a0c]">
                  <img
                    src={previewUrl}
                    alt="Foto seleccionada para escaneo"
                    className={`mx-auto max-h-[400px] w-full object-contain transition-all duration-500 ${
                      loading ? "brightness-90 contrast-105" : ""
                    }`}
                  />

                  <ScanReticle active={loading} />

                  {/* Animated biometric laser sweep */}
                  <AnimatePresence>
                    {loading && (
                      <>
                        <motion.div
                          initial={{ top: "0%" }}
                          animate={{ top: ["0%", "98%", "0%"] }}
                          transition={{
                            duration: 2.6,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                          className="pointer-events-none absolute inset-x-0 z-10 h-[3px] bg-gradient-to-r from-transparent via-[#30d158] to-transparent shadow-[0_0_22px_4px_rgba(48,209,88,0.55)]"
                        />
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.55)_100%)]"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-10 pb-4">
                          <div className="flex items-center justify-center gap-2 text-[13.5px] font-medium text-[#f5f5f7]">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#30d158]" />
                            <AnimatePresence mode="wait">
                              <motion.span
                                key={stepIdx}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{ duration: 0.22 }}
                              >
                                {SCAN_STEPS[stepIdx]}
                              </motion.span>
                            </AnimatePresence>
                          </div>
                        </div>
                      </>
                    )}
                  </AnimatePresence>

                  {!loading && (
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-[12px] font-medium text-[#f5f5f7] backdrop-blur-md"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Cambiar
                    </button>
                  )}
                </div>

                {loading && (
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <motion.div
                      className="h-full bg-[#30d158]"
                      initial={{ width: "8%" }}
                      animate={{ width: ["12%", "78%", "92%"] }}
                      transition={{ duration: 9, ease: "easeOut" }}
                    />
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    className="rounded-2xl border border-[#ff453a]/30 bg-[#1a1112] px-4 py-3 text-[13px] text-[#ff9a94]"
                  >
                    {error}
                  </p>
                )}

                {!loading && (
                  <button
                    type="button"
                    onClick={() => void handleAnalyze()}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-bold text-black transition-transform active:scale-[0.98]"
                  >
                    <Sparkles className="h-4.5 w-4.5" />
                    {error ? "Reintentar escaneo" : "Iniciar escaneo IA"}
                  </button>
                )}
              </motion.div>
            )}

            {/* STATE 3: Rich Structured Animated Report */}
            {report && (
              <div className="space-y-4 pb-6">
                {/* Hero summary card with photo + animated Symmetry ring */}
                <motion.section
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  className="flex items-center gap-4 rounded-[20px] bg-[#141414] p-4"
                >
                  {previewUrl && (
                    <div className="relative h-[88px] w-[70px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a0c]">
                      <img
                        src={previewUrl}
                        alt="Foto analizada"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute right-1 bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#30d158] text-black">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-medium text-[#30d158]">
                      Escaneo completado
                    </p>
                    <h2 className="mt-0.5 text-[16.5px] font-semibold leading-snug text-[#f5f5f7]">
                      {report.proporcion}
                    </h2>
                    <p className="mt-1 text-[11px] text-[#8e8e93]">
                      {modelUsed === "gemini-3.5-flash-lite"
                        ? "Gemini 3.5 Flash-Lite"
                        : "Gemini Helium (fallback)"}
                    </p>
                  </div>

                  <SymmetryRing score={report.puntuacionSimetria} />
                </motion.section>

                {/* General analysis paragraph */}
                <motion.section
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 }}
                  className="rounded-[18px] bg-[#141414] p-4"
                >
                  <p className="text-[14px] leading-[1.6] whitespace-pre-wrap text-[#e5e5ea]">
                    {report.resumen}
                  </p>
                </motion.section>

                {/* Puntos fuertes */}
                {report.puntosFuertes.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.14 }}
                    className="space-y-2.5"
                  >
                    <div className="flex items-center gap-2 px-0.5 text-[14.5px] font-semibold text-[#f5f5f7]">
                      <CheckCircle2 className="h-4.5 w-4.5 text-[#30d158]" />
                      Puntos fuertes
                    </div>
                    <div className="space-y-2">
                      {report.puntosFuertes.map((item, i) => (
                        <div
                          key={`${item.zona}-${i}`}
                          className="rounded-2xl border border-[#30d158]/20 bg-[#30d158]/[0.06] px-4 py-3"
                        >
                          <p className="text-[14px] font-semibold text-[#f5f5f7]">
                            {item.zona}
                          </p>
                          <p className="mt-1 text-[13px] leading-relaxed text-[#c7c7cc]">
                            {item.detalle}
                          </p>
                        </div>
                      ))}
                    </div>
                  </motion.section>
                )}

                {/* Zonas con margen de mejora */}
                {report.zonasMejorar.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="space-y-2.5"
                  >
                    <div className="flex items-center gap-2 px-0.5 text-[14.5px] font-semibold text-[#f5f5f7]">
                      <Target className="h-4.5 w-4.5 text-[#d4a652]" />
                      Margen de mejora
                    </div>
                    <div className="space-y-2">
                      {report.zonasMejorar.map((item, i) => (
                        <div
                          key={`${item.zona}-${i}`}
                          className="rounded-2xl border border-[#d4a652]/20 bg-[#d4a652]/[0.06] px-4 py-3"
                        >
                          <p className="text-[14px] font-semibold text-[#f5f5f7]">
                            {item.zona}
                          </p>
                          <p className="mt-1 text-[13px] leading-relaxed text-[#c7c7cc]">
                            {item.detalle}
                          </p>
                        </div>
                      ))}
                    </div>
                  </motion.section>
                )}

                {/* Plan próximos 30 días */}
                {report.planMensual.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.26 }}
                    className="space-y-2.5"
                  >
                    <div className="flex items-center gap-2 px-0.5 text-[14.5px] font-semibold text-[#f5f5f7]">
                      <TrendingUp className="h-4.5 w-4.5 text-[#f5f5f7]" />
                      Plan próximos 30 días
                    </div>
                    <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[18px] bg-[#141414]">
                      {report.planMensual.map((step, i) => (
                        <div key={`${step.titulo}-${i}`} className="flex gap-3 px-4 py-3.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.09] tabular-nums text-[12px] font-semibold text-[#f5f5f7]">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-[#f5f5f7]">
                              {step.titulo}
                            </p>
                            <p className="mt-0.5 text-[13px] leading-relaxed text-[#a1a1aa]">
                              {step.accion}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.section>
                )}

                {/* Consejo postural */}
                {report.consejoPostural && (
                  <motion.section
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.32 }}
                    className="flex gap-3 rounded-[18px] bg-[#1c1c1e] px-4 py-3.5"
                  >
                    <Compass className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#a1a1aa]" />
                    <div>
                      <p className="text-[12.5px] font-semibold text-[#f5f5f7]">
                        Consejo técnico
                      </p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-[#a1a1aa]">
                        {report.consejoPostural}
                      </p>
                    </div>
                  </motion.section>
                )}
              </div>
            )}
          </main>

          {/* Footer actions on completed report */}
          {report && (
            <footer className="flex shrink-0 items-center gap-2.5 border-t border-white/[0.06] bg-black px-5 pt-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={handleReset}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[#141414] text-[14px] font-semibold text-white active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" />
                Nuevo escaneo
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[46px] flex-1 items-center justify-center rounded-full bg-white text-[14.5px] font-bold text-black active:scale-[0.98]"
              >
                Listo
              </button>
            </footer>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
