import { EXERCISES } from "@/data/exercises";
import { MUSCLES, RANK_META } from "@/data/muscles";
import type {
  ChatMessage,
  MuscleId,
  MuscleStatus,
  ProposedRoutine,
  Routine,
  UserProfile,
  WorkoutSession,
} from "@/types/gym";

export const PRIMARY_MODEL = "gemini-3.5-flash-lite" as const;
export const FALLBACK_MODEL = "gemini-helium" as const;

const GEMINI_ENDPOINT_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

export interface CoachContextPayload {
  profile: UserProfile;
  routines: Routine[];
  recentWorkouts: WorkoutSession[];
  muscleStatuses: Record<MuscleId, MuscleStatus>;
}

export interface GeminiResponse {
  text: string;
  modelUsed: typeof PRIMARY_MODEL | typeof FALLBACK_MODEL;
  usedFallback: boolean;
  proposedRoutine?: ProposedRoutine;
}

export function resolveApiKey(customApiKey?: string): string {
  const custom = (customApiKey ?? "").trim();
  if (custom.length > 0) return custom;
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY ?? "").trim();
  return envKey;
}

function buildSystemInstruction(ctx: CoachContextPayload): string {
  const rankSummary = Object.values(ctx.muscleStatuses)
    .map(
      (s) =>
        `${MUSCLES[s.muscleId].name}: ${RANK_META[s.rank].label} (score ${s.score}, vol ${s.totalVolumeKg} kg)`,
    )
    .join("; ");

  const routinesSummary = ctx.routines
    .slice(0, 8)
    .map((r) => {
      const exList = r.exercises
        .map((e) => {
          const found = EXERCISES.find((x) => x.id === e.exerciseId);
          return found ? `${found.name} (${e.targetSets}x${e.targetReps})` : e.exerciseId;
        })
        .join(", ");
      return `- ${r.name}: ${exList}`;
    })
    .join("\n");

  const historySummary = ctx.recentWorkouts
    .slice(0, 5)
    .map((w) => {
      const date = new Date(w.completedAt).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "short",
      });
      const topEx = w.exercises
        .map((ex) => {
          const maxW = Math.max(...ex.sets.map((s) => s.weightKg));
          return `${ex.exerciseName}${maxW > 0 ? ` ${maxW}kg` : ""}`;
        })
        .slice(0, 4)
        .join(", ");
      return `- ${date} · ${w.routineName} (${w.durationMinutes} min, ${Math.round(w.totalVolumeKg)} kg): ${topEx}`;
    })
    .join("\n");

  // Compute real Personal Records (PRs) from workout history
  const prMap = new Map<string, { name: string; weightKg: number; reps: number }>();
  for (const w of ctx.recentWorkouts) {
    for (const ex of w.exercises) {
      for (const s of ex.sets) {
        const prev = prMap.get(ex.exerciseId);
        if (
          !prev ||
          s.weightKg > prev.weightKg ||
          (s.weightKg === prev.weightKg && s.reps > prev.reps)
        ) {
          prMap.set(ex.exerciseId, {
            name: ex.exerciseName,
            weightKg: s.weightKg,
            reps: s.reps,
          });
        }
      }
    }
  }
  const prsSummary =
    Array.from(prMap.values())
      .sort((a, b) => b.weightKg - a.weightKg)
      .slice(0, 10)
      .map((p) => `${p.name}: ${p.weightKg}kg x ${p.reps}`)
      .join(", ") || "Sin PRs registrados aún.";

  // Identify least recently trained muscles for smarter programming
  const neglectedMuscles =
    Object.values(ctx.muscleStatuses)
      .sort((a, b) => {
        const ta = a.lastTrainedAt ? new Date(a.lastTrainedAt).getTime() : 0;
        const tb = b.lastTrainedAt ? new Date(b.lastTrainedAt).getTime() : 0;
        return ta - tb;
      })
      .slice(0, 4)
      .map((s) => {
        const daysAgo = s.lastTrainedAt
          ? Math.max(0, Math.floor((Date.now() - new Date(s.lastTrainedAt).getTime()) / 86400000))
          : null;
        return `${MUSCLES[s.muscleId].name} (${daysAgo === null ? "sin entrenar" : `hace ${daysAgo}d`})`;
      })
      .join(", ") || "Sin datos.";

  return [
    "Eres FORMA Coach, un entrenador de fuerza e hipertrofia minimalista, preciso y directo.",
    "Responde siempre en español natural, con párrafos breves y sin relleno ni entusiasmo artificial.",
    "No uses emojis en exceso ni formato recargado. Prioriza recomendaciones concretas basadas en sobrecarga progresiva, PRs reales y recuperación muscular.",
    "",
    `Perfil del usuario: ${ctx.profile.name}, peso corporal ${ctx.profile.bodyWeightKg} kg, meta semanal ${ctx.profile.weeklyGoalDays} días.`,
    `Rangos musculares actuales: ${rankSummary || "Sin datos aún."}`,
    `Músculos menos trabajados recientemente (prioridad): ${neglectedMuscles}`,
    `Récords personales (PRs): ${prsSummary}`,
    "Rutinas actuales:",
    routinesSummary || "- Ninguna todavía.",
    "Últimas sesiones:",
    historySummary || "- Sin sesiones registradas todavía.",
    "",
    "MUY IMPORTANTE: Si en tu respuesta propones una rutina o sesión concreta de entrenamiento, incluye al final del mensaje exactamente un bloque con este formato JSON válido para que la app pueda guardarla con un toque:",
    "```forma-routine",
    '{"name":"Nombre corto","description":"Resumen de una frase","exercises":[{"name":"Nombre del ejercicio","primaryMuscle":"pecho|espalda|hombros|biceps|triceps|antebrazos|abdomen|cuadriceps|isquiotibiales|gluteos|gemelos","sets":3,"reps":"8-10","weightKg":40}]}',
    "```",
    "Usa nombres de ejercicios estándar de gimnasio en español.",
  ].join("\n");
}

function parseProposedRoutine(rawText: string): {
  cleanText: string;
  proposedRoutine?: ProposedRoutine;
} {
  const regex = /```forma-routine\s*([\s\S]*?)```/i;
  const match = rawText.match(regex);
  if (!match) {
    return { cleanText: rawText.trim() };
  }

  const cleanText = rawText.replace(regex, "").trim();
  try {
    const parsed = JSON.parse(match[1].trim()) as Partial<ProposedRoutine>;
    if (
      !parsed ||
      typeof parsed.name !== "string" ||
      !Array.isArray(parsed.exercises) ||
      parsed.exercises.length === 0
    ) {
      return { cleanText };
    }

    const validMuscles = new Set<string>(Object.keys(MUSCLES));
    const exercises = parsed.exercises
      .filter((e) => e && typeof e.name === "string" && e.name.trim().length > 0)
      .slice(0, 10)
      .map((e) => {
        const primary: MuscleId = validMuscles.has(e.primaryMuscle)
          ? (e.primaryMuscle as MuscleId)
          : "pecho";
        return {
          name: e.name.trim(),
          primaryMuscle: primary,
          sets: Number.isFinite(e.sets) && e.sets > 0 ? Math.min(8, Math.round(e.sets)) : 3,
          reps: typeof e.reps === "string" && e.reps.trim() ? e.reps.trim() : "8-12",
          weightKg:
            typeof e.weightKg === "number" && Number.isFinite(e.weightKg) && e.weightKg >= 0
              ? e.weightKg
              : undefined,
        };
      });

    if (exercises.length === 0) return { cleanText };

    return {
      cleanText: cleanText || `He preparado la rutina «${parsed.name}».`,
      proposedRoutine: {
        name: parsed.name.trim(),
        description:
          typeof parsed.description === "string" ? parsed.description.trim() : undefined,
        exercises,
      },
    };
  } catch {
    return { cleanText };
  }
}

function isAbortOrTimeoutError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; message?: string };
  return (
    e.name === "AbortError" ||
    e.name === "TimeoutError" ||
    /abort|timed?\s*out/i.test(e.message ?? "")
  );
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  systemInstruction: string,
  history: ChatMessage[],
  userMessage: string,
  timeoutMs: number,
): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(new Error("timeout")),
    timeoutMs,
  );

  try {
    // Exclude failed error bubbles and avoid duplicating the latest user message
    const cleanHistory = history.filter((m) => !m.error && m.content.trim().length > 0);
    const trimmedHistory = cleanHistory.slice(-10);
    const last = trimmedHistory[trimmedHistory.length - 1];
    const shouldSkipAppend =
      last && last.role === "user" && last.content.trim() === userMessage.trim();

    const contents = [
      ...trimmedHistory.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      ...(shouldSkipAppend
        ? []
        : [
            {
              role: "user" as const,
              parts: [{ text: userMessage }],
            },
          ]),
    ];

    const response = await fetch(
      `${GEMINI_ENDPOINT_BASE}/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1200,
          },
        }),
      },
    );

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(
        `HTTP ${response.status} (${model})${errorBody ? `: ${errorBody.slice(0, 180)}` : ""}`,
      );
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!text) {
      throw new Error(`Respuesta vacía de ${model}`);
    }

    return text;
  } catch (err) {
    if (isAbortOrTimeoutError(err)) {
      throw new Error(`Tiempo de espera agotado con ${model}.`);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface PhysiqueScanPoint {
  zona: string;
  detalle: string;
}

export interface PhysiqueScanStep {
  titulo: string;
  accion: string;
}

export interface PhysiqueScanReport {
  resumen: string;
  puntuacionSimetria: number;
  proporcion: string;
  puntosFuertes: PhysiqueScanPoint[];
  zonasMejorar: PhysiqueScanPoint[];
  planMensual: PhysiqueScanStep[];
  consejoPostural: string;
  rawText?: string;
}

function parsePhysiqueScanReport(raw: string): PhysiqueScanReport {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // Try extracting first {...} block in case model added leading/trailing prose
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Partial<PhysiqueScanReport>;
      if (parsed && typeof parsed.resumen === "string" && parsed.resumen.trim().length > 0) {
        const score = Number(parsed.puntuacionSimetria);
        return {
          resumen: parsed.resumen.trim(),
          puntuacionSimetria:
            Number.isFinite(score) && score >= 1 && score <= 100 ? Math.round(score) : 78,
          proporcion:
            typeof parsed.proporcion === "string" && parsed.proporcion.trim()
              ? parsed.proporcion.trim()
              : "Equilibrada",
          puntosFuertes: Array.isArray(parsed.puntosFuertes)
            ? parsed.puntosFuertes
                .filter((p) => p && typeof p.zona === "string" && typeof p.detalle === "string")
                .slice(0, 4)
            : [],
          zonasMejorar: Array.isArray(parsed.zonasMejorar)
            ? parsed.zonasMejorar
                .filter((p) => p && typeof p.zona === "string" && typeof p.detalle === "string")
                .slice(0, 4)
            : [],
          planMensual: Array.isArray(parsed.planMensual)
            ? parsed.planMensual
                .filter((p) => p && typeof p.titulo === "string" && typeof p.accion === "string")
                .slice(0, 4)
            : [],
          consejoPostural:
            typeof parsed.consejoPostural === "string" ? parsed.consejoPostural.trim() : "",
        };
      }
    } catch {
      // Fall through to clean text fallback
    }
  }

  return {
    resumen: raw.trim(),
    puntuacionSimetria: 78,
    proporcion: "Evaluación visual",
    puntosFuertes: [],
    zonasMejorar: [],
    planMensual: [],
    consejoPostural: "",
    rawText: raw.trim(),
  };
}

async function callGeminiVision(
  model: string,
  apiKey: string,
  prompt: string,
  base64Data: string,
  mimeType: string,
  timeoutMs: number,
): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(new Error("timeout")),
    timeoutMs,
  );
  try {
    const response = await fetch(
      `${GEMINI_ENDPOINT_BASE}/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.55,
            maxOutputTokens: 2000,
          },
        }),
      },
    );

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(
        `HTTP ${response.status} (${model})${errorBody ? `: ${errorBody.slice(0, 160)}` : ""}`,
      );
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!text) throw new Error(`Respuesta vacía de ${model}`);
    return text;
  } catch (err) {
    if (isAbortOrTimeoutError(err)) {
      throw new Error(`Tiempo de espera agotado con ${model}.`);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function analyzePhysiqueScan(params: {
  dataUrl: string;
  profile: UserProfile;
  muscleStatuses: Record<MuscleId, MuscleStatus>;
  customApiKey?: string;
}): Promise<{
  report: PhysiqueScanReport;
  modelUsed: typeof PRIMARY_MODEL | typeof FALLBACK_MODEL;
}> {
  const apiKey = resolveApiKey(params.customApiKey);
  if (!apiKey) {
    throw new Error("No hay API Key de Gemini configurada en .env.");
  }

  const [header, base64Data] = params.dataUrl.split(",");
  if (!base64Data) throw new Error("La imagen no es válida.");
  const mimeMatch = header.match(/data:(.*?);/);
  const mimeType = mimeMatch?.[1] || "image/jpeg";

  const ranksLine = Object.values(params.muscleStatuses)
    .map((s) => `${MUSCLES[s.muscleId].name}: ${RANK_META[s.rank].label} (${s.score} pts)`)
    .join(", ");

  const prompt = [
    "Eres FORMA Coach, un preparador físico de élite y especialista en biomecánica y estética muscular.",
    "Analiza la imagen enviada con ojo técnico, respetuoso, honesto, cercano y muy útil en español natural.",
    `Perfil: ${params.profile.name}, peso corporal ${params.profile.bodyWeightKg} kg.`,
    `Rangos registrados actualmente en la app: ${ranksLine}.`,
    "",
    "Responde ÚNICAMENTE con un objeto JSON válido (sin markdown ni texto fuera del JSON) con esta estructura exacta:",
    "{",
    '  "resumen": "Análisis general completo de 3 a 4 frases evaluando composición visual, proporciones, desarrollo global y coherencia con sus rangos registrados.",',
    '  "puntuacionSimetria": 82,',
    '  "proporcion": "Ej. V-taper equilibrado / Hombro-cintura sólida / Base atlética en desarrollo",',
    '  "puntosFuertes": [',
    '    { "zona": "Nombre del grupo", "detalle": "Explicación concreta y detallada de 1-2 frases sobre lo que se ve bien desarrollado o proporcionado." }',
    "  ],",
    '  "zonasMejorar": [',
    '    { "zona": "Nombre del grupo", "detalle": "Explicación constructiva de 1-2 frases sobre por qué conviene darle prioridad ahora y cómo equilibraría la silueta." }',
    "  ],",
    '  "planMensual": [',
    '    { "titulo": "Acción clara y corta", "accion": "Recomendación práctica específica con frecuencia semanal, rango de series/repeticiones y ejercicios clave." }',
    "  ],",
    '  "consejoPostural": "Consejo técnico breve y aplicable sobre postura, alineación o control escapular/pélvico."',
    "}",
    "",
    "Incluye entre 2 y 3 elementos en puntosFuertes, 2 y 3 en zonasMejorar y 3 a 4 en planMensual.",
    "No des diagnósticos médicos ni porcentajes de grasa clínica. Si la foto no permite ver bien alguna zona (iluminación, ropa o ángulo), indícalo honestamente en el resumen y enfócate en lo visible y en los rangos registrados.",
  ].join("\n");

  try {
    const raw = await callGeminiVision(PRIMARY_MODEL, apiKey, prompt, base64Data, mimeType, 30000);
    return { report: parsePhysiqueScanReport(raw), modelUsed: PRIMARY_MODEL };
  } catch (err) {
    console.warn(`[FORMA Scan] ${PRIMARY_MODEL} falló, usando fallback ${FALLBACK_MODEL}:`, err);
    const raw = await callGeminiVision(FALLBACK_MODEL, apiKey, prompt, base64Data, mimeType, 30000);
    return { report: parsePhysiqueScanReport(raw), modelUsed: FALLBACK_MODEL };
  }
}

export async function sendCoachMessage(params: {
  message: string;
  history: ChatMessage[];
  context: CoachContextPayload;
  customApiKey?: string;
}): Promise<GeminiResponse> {
  const apiKey = resolveApiKey(params.customApiKey);
  if (!apiKey) {
    throw new Error(
      "No hay API Key de Gemini configurada. Añádela en Perfil → API Key.",
    );
  }

  const systemInstruction = buildSystemInstruction(params.context);

  try {
    const raw = await callGeminiModel(
      PRIMARY_MODEL,
      apiKey,
      systemInstruction,
      params.history,
      params.message,
      35000,
    );
    const { cleanText, proposedRoutine } = parseProposedRoutine(raw);
    return {
      text: cleanText,
      modelUsed: PRIMARY_MODEL,
      usedFallback: false,
      proposedRoutine,
    };
  } catch (primaryErr) {
    console.warn(
      `[FORMA Coach] ${PRIMARY_MODEL} falló, activando fallback ${FALLBACK_MODEL}:`,
      primaryErr,
    );
    try {
      const raw = await callGeminiModel(
        FALLBACK_MODEL,
        apiKey,
        systemInstruction,
        params.history,
        params.message,
        45000,
      );
      const { cleanText, proposedRoutine } = parseProposedRoutine(raw);
      return {
        text: cleanText,
        modelUsed: FALLBACK_MODEL,
        usedFallback: true,
        proposedRoutine,
      };
    } catch (fallbackErr) {
      if (isAbortOrTimeoutError(fallbackErr) || isAbortOrTimeoutError(primaryErr)) {
        throw new Error(
          "El Coach IA tardó demasiado en responder. Revisa tu conexión e inténtalo de nuevo.",
        );
      }
      throw fallbackErr;
    }
  }
}
