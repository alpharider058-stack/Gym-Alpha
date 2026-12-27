import { useMemo, useState } from "react";
import { Check, Plus, Search, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EXERCISES, EXERCISE_MAP } from "@/data/exercises";
import { MUSCLES } from "@/data/muscles";
import type { Routine, RoutineExercise } from "@/types/gym";
import { triggerHaptic } from "@/utils/format";

interface RoutineEditorSheetProps {
  open: boolean;
  initialRoutine: Routine | null;
  onClose: () => void;
  onSave: (routine: Omit<Routine, "id" | "createdAt" | "updatedAt"> & { id?: string }) => void;
  onDelete?: (routineId: string) => void;
}

export function RoutineEditorSheet({
  open,
  initialRoutine,
  onClose,
  onSave,
  onDelete,
}: RoutineEditorSheetProps) {
  const [name, setName] = useState(initialRoutine?.name ?? "");
  const [description, setDescription] = useState(initialRoutine?.description ?? "");
  const [items, setItems] = useState<RoutineExercise[]>(
    initialRoutine?.exercises ?? [],
  );
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  // Sync draft when opening for a different routine
  const [syncedId, setSyncedId] = useState<string | null | undefined>(undefined);
  const targetKey = open ? (initialRoutine?.id ?? "new") : null;
  if (targetKey !== syncedId) {
    setSyncedId(targetKey);
    if (open) {
      setName(initialRoutine?.name ?? "");
      setDescription(initialRoutine?.description ?? "");
      setItems(initialRoutine?.exercises ?? []);
      setPicking(false);
      setQuery("");
      setError("");
    }
  }

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return EXERCISES;
    return EXERCISES.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        MUSCLES[e.primaryMuscle].name.toLowerCase().includes(q),
    );
  }, [query]);

  const toggleExercise = (exerciseId: string) => {
    triggerHaptic(6);
    setItems((prev) => {
      const exists = prev.some((x) => x.exerciseId === exerciseId);
      if (exists) return prev.filter((x) => x.exerciseId !== exerciseId);
      const ex = EXERCISE_MAP[exerciseId];
      if (!ex) return prev;
      return [
        ...prev,
        {
          exerciseId,
          targetSets: 3,
          targetReps: "8-10",
          defaultWeightKg: 0,
        },
      ];
    });
  };

  const updateItem = (exerciseId: string, patch: Partial<RoutineExercise>) => {
    setItems((prev) =>
      prev.map((x) => (x.exerciseId === exerciseId ? { ...x, ...patch } : x)),
    );
  };

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Escribe un nombre para la rutina.");
      return;
    }
    if (items.length === 0) {
      setError("Añade al menos un ejercicio.");
      return;
    }
    triggerHaptic(12);
    onSave({
      id: initialRoutine?.id,
      name: trimmed,
      description: description.trim() || undefined,
      exercises: items,
      source: initialRoutine?.source ?? "manual",
      lastPerformedAt: initialRoutine?.lastPerformedAt,
    });
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={
        picking
          ? "Añadir ejercicios"
          : initialRoutine
            ? "Editar rutina"
            : "Nueva rutina"
      }
      maxHeightClass="max-h-[88dvh]"
      footer={
        picking ? (
          <button
            type="button"
            onClick={() => setPicking(false)}
            className="w-full rounded-full bg-white py-3.5 text-[15px] font-bold text-black transition-transform active:scale-[0.98]"
          >
            Listo ({items.length})
          </button>
        ) : undefined
      }
    >
      {picking ? (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8e8e93]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ejercicio o músculo"
              aria-label="Buscar ejercicio"
              className="w-full rounded-xl border border-white/[0.08] bg-[#1a1a1e] py-2.5 pr-3 pl-10 text-[16px] text-[#f5f5f7] outline-none focus:border-white/25"
            />
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1a1a1e]">
            {filteredCatalog.map((ex) => {
              const selected = items.some((i) => i.exerciseId === ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => toggleExercise(ex.id)}
                  className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors active:bg-white/[0.05]"
                >
                  <div>
                    <p className="text-[14.5px] font-medium text-[#f5f5f7]">{ex.name}</p>
                    <p className="text-[12px] text-[#8e8e93]">
                      {MUSCLES[ex.primaryMuscle].name} · {ex.equipment}
                    </p>
                  </div>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      selected
                        ? "border-[#30d158] bg-[#30d158] text-black"
                        : "border-white/20 text-transparent"
                    }`}
                  >
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] text-[#8e8e93]">Nombre</span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Ej. Torso fuerza"
                className="w-full rounded-xl border border-white/[0.08] bg-[#1a1a1e] px-3.5 py-3 text-[16px] text-[#f5f5f7] outline-none focus:border-white/25"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[12.5px] text-[#8e8e93]">
                Enfoque (opcional)
              </span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Pecho, espalda y brazos"
                className="w-full rounded-xl border border-white/[0.08] bg-[#1a1a1e] px-3.5 py-2.5 text-[16px] text-[#f5f5f7] outline-none focus:border-white/25"
              />
            </label>
          </div>

          {/* Selected exercises */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#a1a1aa]">
                Ejercicios ({items.length})
              </span>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-white/[0.09] px-3 text-[12.5px] font-medium text-[#f5f5f7] active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir
              </button>
            </div>

            {items.length === 0 ? (
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 py-7 text-[14px] text-[#8e8e93] transition-colors hover:border-white/25 hover:text-[#f5f5f7]"
              >
                <Plus className="h-4 w-4" />
                Seleccionar ejercicios del catálogo
              </button>
            ) : (
              <div className="space-y-2">
                {items.map((item) => {
                  const ex = EXERCISE_MAP[item.exerciseId];
                  if (!ex) return null;
                  return (
                    <div
                      key={item.exerciseId}
                      className="rounded-[16px] bg-[#1c1c1e] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[14px] font-medium text-[#f5f5f7]">{ex.name}</p>
                          <p className="text-[12px] text-[#8e8e93]">
                            {MUSCLES[ex.primaryMuscle].name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleExercise(item.exerciseId)}
                          aria-label={`Quitar ${ex.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#8e8e93] hover:bg-white/[0.06] hover:text-[#ff453a]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <label className="block">
                          <span className="mb-1 block text-[11px] text-[#8e8e93]">Series</span>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={item.targetSets}
                            onChange={(e) =>
                              updateItem(item.exerciseId, {
                                targetSets: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                              })
                            }
                            className="w-full rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-center text-[13.5px] tabular-nums text-[#f5f5f7]"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[11px] text-[#8e8e93]">Reps</span>
                          <input
                            type="text"
                            value={item.targetReps}
                            onChange={(e) =>
                              updateItem(item.exerciseId, { targetReps: e.target.value })
                            }
                            className="w-full rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-center text-[13.5px] tabular-nums text-[#f5f5f7]"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[11px] text-[#8e8e93]">Kg base</span>
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            value={item.defaultWeightKg}
                            onChange={(e) =>
                              updateItem(item.exerciseId, {
                                defaultWeightKg: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-center text-[13.5px] tabular-nums text-[#f5f5f7]"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-[13px] text-[#ff453a]">
              {error}
            </p>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="w-full rounded-full bg-white py-3.5 text-[15px] font-bold text-black transition-transform active:scale-[0.98]"
            >
              Guardar rutina
            </button>

            {initialRoutine && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(initialRoutine.id);
                  onClose();
                }}
                className="w-full rounded-full py-2.5 text-[14px] font-medium text-[#ff453a] active:bg-white/[0.04]"
              >
                Eliminar rutina
              </button>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
