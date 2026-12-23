import React from 'react';
import { Lock } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { DEFAULT_CHAPTERS, DEFAULT_CREATOR_NOTES } from '../../data/sampleDiary';
import type { DiaryChapterKey } from '../../types/diary';

export const WizardChaptersCard: React.FC = () => {
  const { data, updateData } = useDiary();
  const chapters =
    data.chapters && data.chapters.length > 0 ? data.chapters : DEFAULT_CHAPTERS;
  const creatorNotes = data.creatorNotes ?? DEFAULT_CREATOR_NOTES;

  const updateChapter = (key: DiaryChapterKey, field: 'title' | 'intro', value: string) => {
    const next = chapters.map((ch) => (ch.key === key ? { ...ch, [field]: value } : ch));
    updateData('chapters', next);
  };

  const updateChapterNote = (key: DiaryChapterKey, value: string) => {
    updateData('creatorNotes', {
      ...creatorNotes,
      chapterNotes: {
        ...(creatorNotes.chapterNotes ?? {}),
        [key]: value,
      },
    });
  };

  return (
    <div className="space-y-7">
      {/* Guest-facing chapter titles & short introductions */}
      <div className="space-y-4">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink">
            Story Chapters
          </h3>
          <p className="text-sm text-ink-soft mt-0.5">
            Shown softly inside the Guest diary as subtle editorial chapter headings.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chapters.map((ch) => (
            <div
              key={ch.key}
              className="rounded-[16px] bg-[#f8f1e4] border border-[#3a2a24]/10 p-4 space-y-2.5"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7a3e48]">
                Chapter {ch.number} · {ch.key}
              </span>
              <input
                type="text"
                value={ch.title}
                onChange={(e) => updateChapter(ch.key, 'title', e.target.value)}
                className="diary-input text-sm font-display py-2"
                placeholder="Chapter title…"
              />
              <input
                type="text"
                value={ch.intro}
                onChange={(e) => updateChapter(ch.key, 'intro', e.target.value)}
                className="diary-input font-hand text-lg py-1.5"
                placeholder="One gentle intro sentence…"
              />
              <input
                type="text"
                value={creatorNotes.chapterNotes?.[ch.key] ?? ''}
                onChange={(e) => updateChapterNote(ch.key, e.target.value)}
                className="diary-input text-xs py-1.5 border-dashed bg-[#f3ead9]/70"
                placeholder="Private reminder for you only (never published)…"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Private Creator-only notes box — explicitly stripped on publish */}
      <div className="rounded-[18px] bg-[#f3ead9] border border-dashed border-[#7a3e48]/35 p-5 space-y-3">
        <div className="flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-[#7a3e48] mt-0.5 shrink-0" />
          <div>
            <h4 className="font-display text-lg font-semibold text-ink">
              Private Creator Notes (Creator-only)
            </h4>
            <p className="font-mono text-[11px] text-ink-muted leading-relaxed">
              Stays strictly in your Creator draft. Automatically stripped from every published Guest link and snapshot.
            </p>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[11px] text-ink-muted">
            internal description / summary
          </span>
          <input
            type="text"
            value={creatorNotes.internalSummary}
            onChange={(e) =>
              updateData('creatorNotes', {
                ...creatorNotes,
                internalSummary: e.target.value,
              })
            }
            className="diary-input text-sm py-2 bg-[#fffdf8]"
            placeholder="e.g., Surprise birthday edition — check final song timing before sharing"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-mono text-[11px] text-ink-muted">
            personal checklist &amp; reminders
          </span>
          <textarea
            rows={4}
            value={creatorNotes.privateNotes}
            onChange={(e) =>
              updateData('creatorNotes', {
                ...creatorNotes,
                privateNotes: e.target.value,
              })
            }
            className="diary-input text-sm leading-relaxed bg-[#fffdf8] resize-y"
            placeholder="Ideas, gift prep notes, photo order reminders — only you can ever see this…"
          />
        </label>
      </div>
    </div>
  );
};
