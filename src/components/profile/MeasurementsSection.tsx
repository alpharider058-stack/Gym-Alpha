import { useMemo, useRef, useState } from "react";
import { Camera, Plus, Trash2, X } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import type { ProgressEntry } from "@/types/gym";
import { compressImageToDataUrl, triggerHaptic } from "@/utils/format";

interface MeasurementsSheetProps {
  open: boolean;
  defaultWeightKg: number;
  onClose: () => void;
  onSave: (entry: { weightKg: number; photoDataUrl?: string; note?: string }) => void;
}

export function MeasurementsSheet({
  open,
  defaultWeightKg,
  onClose,
  onSave,
}: MeasurementsSheetProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [weight, setWeight] = useState(String(defaultWeightKg));
  const [note, setNote] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);

  if (open && !wasOpen) {
    setWasOpen(true);
    setWeight(String(defaultWeightKg));
    setNote("");
    setPhotoUrl(undefined);
    setError(null);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 720, 0.72);
      setPhotoUrl(compressed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la imagen.");
    }
  };

  const handleSave = () => {
    const parsed = Number(weight);
    if (!Number.isFinite(parsed) || parsed < 25 || parsed > 300) {
      setError("Introduce un peso válido entre 25 y 300 kg.");
      return;
    }
    onSave({
      weightKg: parsed,
      photoDataUrl: photoUrl,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Nueva medida">
      <div className="space-y-4 pb-2">
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] text-[#8e8e93]">Peso corporal (kg)</span>
          <input
            type="number"
            inputMode="decimal"
            step={0.1}
            value={weight}
            onChange={(e) => {
              setWeight(e.target.value);
              if (error) setError(null);
            }}
            className="w-full rounded-xl border border-white/[0.08] bg-[#1a1a1e] px-3.5 py-3 text-[16px] font-medium tabular-nums text-[#f5f5f7] outline-none focus:border-white/25"
          />
        </label>

        <div className="space-y-1.5">
          <span className="block text-[12.5px] text-[#8e8e93]">
            Foto de progreso (opcional)
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {photoUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0a0a0c]">
              <img
                src={photoUrl}
                alt="Foto de progreso"
                className="max-h-[220px] w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotoUrl(undefined)}
                aria-label="Quitar foto"
                className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-[#f5f5f7] backdrop-blur-md"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[96px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-[#16161a] text-[14px] text-[#a1a1aa] active:bg-white/[0.04]"
            >
              <Camera className="h-4.5 w-4.5" />
              Subir foto
            </button>
          )}
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] text-[#8e8e93]">Nota (opcional)</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ej. En ayunas"
            className="w-full rounded-xl border border-white/[0.08] bg-[#1a1a1e] px-3.5 py-2.5 text-[14.5px] text-[#f5f5f7] outline-none focus:border-white/25"
          />
        </label>

        {error && (
          <p role="alert" className="text-[13px] text-[#ff453a]">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleSave}
          className="w-full rounded-full bg-white py-3.5 text-[15px] font-bold text-black active:scale-[0.98]"
        >
          Guardar progreso
        </button>
      </div>
    </BottomSheet>
  );
}

interface MeasurementsSectionProps {
  entries: ProgressEntry[];
  currentWeightKg: number;
  onAdd: () => void;
  onDelete: (id: string) => void;
}

function formatEntryDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
  });
}

export function MeasurementsSection({
  entries,
  currentWeightKg,
  onAdd,
  onDelete,
}: MeasurementsSectionProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<ProgressEntry | null>(null);

  const weightPoints = useMemo(() => {
    const sorted = [...entries].reverse();
    if (sorted.length < 2) return null;
    const weights = sorted.map((e) => e.weightKg);
    const min = Math.min(...weights);
    const max = Math.max(...weights);
    const span = Math.max(0.5, max - min);
    const pts = sorted.map((e, i) => {
      const x = (i / (sorted.length - 1)) * 260 + 10;
      const y = 52 - ((e.weightKg - min) / span) * 38;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return { polyline: pts.join(" "), min, max };
  }, [entries]);

  return (
    <div className="space-y-4 px-5 pt-4">
      {/* Weight summary + sparkline */}
      <div className="rounded-[18px] bg-[#141414] p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[12px] font-medium text-[#8e8e93]">Peso actual</p>
            <p className="mt-0.5 tabular-nums text-[26px] font-extrabold tracking-[-0.025em] text-white">
              {currentWeightKg} kg
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(7);
              onAdd();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-black active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Registrar
          </button>
        </div>

        {weightPoints && (
          <div className="mt-3 pt-2 border-t border-white/[0.06]">
            <svg viewBox="0 0 280 62" className="h-[58px] w-full" aria-hidden="true">
              <polyline
                fill="none"
                stroke="#f5f5f7"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={weightPoints.polyline}
              />
            </svg>
            <div className="flex justify-between text-[11px] tabular-nums text-[#8e8e93]">
              <span>Mín: {weightPoints.min} kg</span>
              <span>Máx: {weightPoints.max} kg</span>
            </div>
          </div>
        )}
      </div>

      {/* Progress photo & weight gallery */}
      {entries.length === 0 ? (
        <div className="rounded-[18px] bg-[#141414] px-4 py-10 text-center">
          <p className="text-[14.5px] font-bold text-white">Sin registros todavía</p>
          <p className="mt-1 text-[13px] font-medium text-[#8e8e93]">
            Añade tu peso y una foto para ver tu evolución.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="overflow-hidden rounded-[18px] bg-[#141414]"
            >
              {entry.photoDataUrl ? (
                <button
                  type="button"
                  onClick={() => setSelectedPhoto(entry)}
                  className="block aspect-[3/4] w-full overflow-hidden bg-[#0a0a0c]"
                >
                  <img
                    src={entry.photoDataUrl}
                    alt={`Progreso del ${formatEntryDate(entry.date)}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ) : (
                <div className="flex aspect-[3/2] w-full items-center justify-center bg-[#16161a] text-[22px] font-semibold tabular-nums text-[#f5f5f7]">
                  {entry.weightKg} kg
                </div>
              )}

              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="tabular-nums text-[14px] font-semibold text-[#f5f5f7]">
                    {entry.weightKg} kg
                  </p>
                  <p className="truncate text-[11.5px] text-[#8e8e93]">
                    {formatEntryDate(entry.date)}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  aria-label="Eliminar registro"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8e8e93] hover:text-[#ff453a]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Fullscreen photo preview sheet */}
      <BottomSheet
        open={selectedPhoto !== null}
        onClose={() => setSelectedPhoto(null)}
        title={
          selectedPhoto
            ? `${selectedPhoto.weightKg} kg · ${formatEntryDate(selectedPhoto.date)}`
            : ""
        }
        maxHeightClass="max-h-[86dvh]"
      >
        {selectedPhoto?.photoDataUrl && (
          <div className="space-y-3 pb-2">
            <img
              src={selectedPhoto.photoDataUrl}
              alt="Foto de progreso"
              className="w-full rounded-2xl object-contain"
            />
            {selectedPhoto.note && (
              <p className="text-[13.5px] text-[#a1a1aa]">{selectedPhoto.note}</p>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
