import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { uploadImage } from '../lib/api';

interface ImageUploadFieldProps {
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  hint?: string;
  previewClassName?: string;
}

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label,
  value,
  onChange,
  hint,
  previewClassName = 'h-36',
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Usa PNG, JPG, WEBP o GIF.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('La imagen no debe superar 4 MB.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const url = await uploadImage(dataUrl);
      onChange(url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{label}</span>

      {value ? (
        <div className="relative overflow-hidden rounded-2xl border border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800">
          <img src={value} alt={label} className={`w-full object-cover ${previewClassName}`} />
          <button
            type="button"
            onClick={() => onChange(null)}
            title="Quitar imagen"
            className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-rose-700 shadow transition hover:bg-white dark:bg-slate-800/90 dark:text-rose-400 dark:hover:bg-slate-700"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <label className="flex h-24 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-600 transition hover:border-violet-400 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-violet-500 dark:hover:text-slate-100">
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_TYPES.join(',')}
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <ImagePlus className="h-5 w-5" />
          )}
          {uploading ? 'Subiendo...' : 'Subir imagen'}
        </label>
      )}

      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
      {error && <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">{error}</p>}
    </div>
  );
}
