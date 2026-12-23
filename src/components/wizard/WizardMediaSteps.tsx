import React, { useRef, useState } from 'react';
import { GripVertical, ImagePlus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { diaryAudio } from '../../utils/audio';
import { compressImageToDataUrl } from '../../utils/imageCompress';
import { WashiTapeStrip } from '../illustrations/HandDrawnSVGs';
import { SafeImage } from '../ui/SafeImage';

const TAPE_CYCLE = ['rose', 'sage', 'honey', 'terracotta'] as const;

export const WizardPhotosStep: React.FC = () => {
  const { data, updateData } = useDiary();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const remaining = 8 - data.photos.length;
    if (remaining <= 0) {
      setErrorMsg('You already have 8 polaroids tucked in.');
      return;
    }

    setBusy(true);
    try {
      const selected = Array.from(files).slice(0, remaining);
      const nextItems = [];
      let skipped = 0;
      for (const file of selected) {
        if (!file.type.startsWith('image/')) {
          skipped += 1;
          continue;
        }
        const url = await compressImageToDataUrl(file, 960, 0.78);
        nextItems.push({
          id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url,
          caption: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
        });
      }
      if (nextItems.length > 0) {
        diaryAudio.playPop();
        updateData('photos', [...data.photos, ...nextItems]);
      }
      if (skipped > 0) {
        setErrorMsg(`Skipped ${skipped} non-image file${skipped > 1 ? 's' : ''}.`);
      }
    } catch {
      setErrorMsg('Could not process one of the images. Try a JPG or PNG.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const movePhoto = (from: number, to: number) => {
    if (to < 0 || to >= data.photos.length || from === to) return;
    const copy = [...data.photos];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    diaryAudio.playTick();
    updateData('photos', copy);
  };

  const removePhoto = (id: string) => {
    const target = data.photos.find((p) => p.id === id);
    if (target?.url.startsWith('blob:')) {
      URL.revokeObjectURL(target.url);
    }
    diaryAudio.playTick();
    updateData(
      'photos',
      data.photos.filter((p) => p.id !== id)
    );
  };

  const updateCaption = (id: string, caption: string) => {
    updateData(
      'photos',
      data.photos.map((p) => (p.id === id ? { ...p, caption } : p))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-ink-muted">
            {data.photos.length} / 8 polaroids · drag cards to reorder · auto-compressed &amp; saved locally
          </p>
          {errorMsg && <p className="text-xs text-terracotta mt-1">{errorMsg}</p>}
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || data.photos.length >= 8}
          className="linen-btn text-sm"
        >
          <ImagePlus className="w-4 h-4 text-terracotta" />
          <span>{busy ? 'Compressing…' : 'Add photos'}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {data.photos.length === 0 ? (
        <div
          onClick={() => inputRef.current?.click()}
          className="rounded-[22px] border-2 border-dashed border-[#3a2a24]/20 bg-[#f9f3e8] p-10 text-center cursor-pointer hover:border-terracotta/50 transition-colors"
        >
          <p className="font-hand text-2xl text-ink-soft">No polaroids yet — tap to add your favourite memories</p>
          <p className="font-mono text-xs text-ink-muted mt-2">or tap &ldquo;Use sample&rdquo; above to preview with ours</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {data.photos.map((photo, idx) => {
            const rot = idx % 2 === 0 ? -1.4 : 1.3;
            const isOver = overIndex === idx && dragIndex !== idx;
            return (
              <div
                key={photo.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverIndex(idx);
                }}
                onDragLeave={() => setOverIndex(null)}
                onDrop={() => {
                  if (dragIndex !== null) movePhoto(dragIndex, idx);
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                className={`relative bg-[#fffcf7] rounded-[16px] p-2.5 pb-3 shadow-md transition-all duration-200 ${
                  isOver ? 'ring-2 ring-terracotta scale-[1.03]' : 'ring-1 ring-[#3a2a24]/10'
                }`}
                style={{ transform: `rotate(${dragIndex === idx ? 0 : rot}deg)` }}
              >
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
                  <WashiTapeStrip
                    color={TAPE_CYCLE[idx % TAPE_CYCLE.length]}
                    rotate={idx % 2 === 0 ? -5 : 4}
                    className="scale-[0.72]"
                  />
                </div>

                <div className="aspect-[4/3] w-full overflow-hidden rounded-[10px] bg-[#efe6d6]">
                  <SafeImage
                    src={photo.url}
                    alt={photo.caption || `Memory ${idx + 1}`}
                    fallbackLabel="Photo missing"
                    className="w-full h-full object-cover"
                    loading="eager"
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-1 text-ink-muted">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] cursor-grab active:cursor-grabbing tabular-nums">
                    <GripVertical className="w-3.5 h-3.5" />
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => movePhoto(idx, idx - 1)}
                      disabled={idx === 0}
                      aria-label="Move photo earlier"
                      className="p-1 rounded hover:bg-[#efe6d6] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePhoto(idx, idx + 1)}
                      disabled={idx === data.photos.length - 1}
                      aria-label="Move photo later"
                      className="p-1 rounded hover:bg-[#efe6d6] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      aria-label="Remove photo"
                      className="p-1 rounded hover:bg-[#f2dfe2] hover:text-terracotta cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={photo.caption}
                  onChange={(e) => updateCaption(photo.id, e.target.value)}
                  placeholder="Write a tiny caption…"
                  className="mt-2 w-full bg-transparent border-b border-dashed border-[#3a2a24]/25 focus:border-terracotta focus:outline-none font-hand text-lg leading-snug text-ink py-0.5"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const WizardPostersStep: React.FC = () => {
  const { data, updateData } = useDiary();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const remaining = 4 - data.posters.length;
    if (remaining <= 0) {
      setErrorMsg('You already have 4 big posters saved.');
      return;
    }

    setBusy(true);
    try {
      const selected = Array.from(files).slice(0, remaining);
      const nextItems = [];
      let skipped = 0;
      for (const file of selected) {
        if (!file.type.startsWith('image/')) {
          skipped += 1;
          continue;
        }
        const url = await compressImageToDataUrl(file, 960, 0.78);
        nextItems.push({
          id: `po-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url,
          caption: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
        });
      }
      if (nextItems.length > 0) {
        diaryAudio.playPop();
        updateData('posters', [...data.posters, ...nextItems]);
      }
      if (skipped > 0) {
        setErrorMsg(`Skipped ${skipped} non-image file${skipped > 1 ? 's' : ''}.`);
      }
    } catch {
      setErrorMsg('Could not process that image.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-ink-muted">
            {data.posters.length} / 4 taped posters · great for collages, certificates, letters or screenshots
          </p>
          {errorMsg && <p className="text-xs text-terracotta mt-1">{errorMsg}</p>}
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || data.posters.length >= 4}
          className="linen-btn text-sm"
        >
          <ImagePlus className="w-4 h-4 text-terracotta" />
          <span>{busy ? 'Compressing…' : 'Add poster'}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
        {data.posters.map((poster, idx) => (
          <div
            key={poster.id}
            className="relative diary-card p-3.5 stitched-inset"
            style={{ transform: `rotate(${idx % 2 === 0 ? -1.1 : 1.1}deg)` }}
          >
            <div className="absolute -top-3 left-5 z-10">
              <WashiTapeStrip color={TAPE_CYCLE[(idx + 1) % TAPE_CYCLE.length]} rotate={-16} />
            </div>
            <div className="absolute -top-3 right-5 z-10">
              <WashiTapeStrip color={TAPE_CYCLE[(idx + 2) % TAPE_CYCLE.length]} rotate={14} />
            </div>

            <div className="aspect-[16/10] w-full overflow-hidden rounded-[14px] bg-[#f4ece0]">
              <SafeImage
                src={poster.url}
                alt={poster.caption || `Poster ${idx + 1}`}
                fallbackLabel="Poster missing"
                className="w-full h-full object-cover"
                loading="eager"
              />
            </div>

            <div className="mt-3 px-2 flex items-center gap-2">
              <input
                type="text"
                value={poster.caption}
                onChange={(e) =>
                  updateData(
                    'posters',
                    data.posters.map((p) => (p.id === poster.id ? { ...p, caption: e.target.value } : p))
                  )
                }
                placeholder="Caption beneath this taped poster…"
                className="flex-1 bg-transparent border-b border-dashed border-[#3a2a24]/25 focus:border-terracotta focus:outline-none font-hand text-xl text-ink py-1"
              />
              <button
                type="button"
                onClick={() => {
                  if (poster.url.startsWith('blob:')) {
                    URL.revokeObjectURL(poster.url);
                  }
                  diaryAudio.playTick();
                  updateData(
                    'posters',
                    data.posters.filter((p) => p.id !== poster.id)
                  );
                }}
                aria-label="Remove poster"
                className="p-2 rounded-lg text-ink-muted hover:text-terracotta hover:bg-[#f2dfe2] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
