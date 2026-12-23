import { deleteCreatorAudio, uploadCreatorAudio, type CreatorAudioKind } from '../services/liveApi';

export const MAX_AUDIO_FILE_BYTES = 12 * 1024 * 1024;
const PUBLIC_STORAGE_MARKER = '/storage/v1/object/public/';

export function extractSupabaseAudioPath(url: string | null | undefined, diaryId: string | null | undefined): string | null {
  if (!url || !diaryId || url.startsWith('blob:')) return null;
  const idx = url.indexOf(PUBLIC_STORAGE_MARKER);
  if (idx < 0) return null;
  const after = url.slice(idx + PUBLIC_STORAGE_MARKER.length);
  const slashIdx = after.indexOf('/');
  if (slashIdx < 0) return null;
  const objectPath = decodeURIComponent(after.slice(slashIdx + 1).split('?')[0] || '');
  if (!objectPath.startsWith(`${diaryId}/`) || objectPath.includes('..')) return null;
  return objectPath;
}

export function validateAudioFile(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const allowedExts = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg', 'webm']);
  const looksAudio = file.type.startsWith('audio/') || allowedExts.has(ext);
  if (!looksAudio) {
    return 'Please choose an audio file (MP3, WAV, M4A, AAC, OGG, or WebM).';
  }
  if (file.size === 0) {
    return 'That audio file appears to be empty.';
  }
  if (file.size > MAX_AUDIO_FILE_BYTES) {
    return 'Audio file is over 12 MB. Please choose a smaller clip.';
  }
  return null;
}

export interface PersistedAudioResult {
  url: string;
  name: string;
  persisted: boolean;
  notice?: string;
}

export async function saveCreatorAudioFile(params: {
  file: Blob;
  fileName: string;
  kind: CreatorAudioKind;
  creatorAccessToken: string | null;
  diaryId: string | null;
  previousUrl?: string | null;
}): Promise<PersistedAudioResult> {
  const { file, fileName, kind, creatorAccessToken, diaryId, previousUrl } = params;

  if (previousUrl?.startsWith('blob:')) {
    URL.revokeObjectURL(previousUrl);
  }

  // Upload to Supabase Storage when authenticated with a cloud diary
  if (creatorAccessToken && diaryId) {
    const uploaded = await uploadCreatorAudio(creatorAccessToken, diaryId, file, {
      kind,
      fileName,
      contentType: file.type || undefined,
    });
    // Best-effort cleanup of replaced cloud object
    const oldPath = extractSupabaseAudioPath(previousUrl, diaryId);
    if (oldPath && oldPath !== uploaded.path) {
      void deleteCreatorAudio(creatorAccessToken, diaryId, oldPath).catch(() => {});
    }
    return {
      url: uploaded.url,
      name: uploaded.name || fileName,
      persisted: true,
    };
  }

  // Graceful offline/local preview fallback
  const blobUrl = URL.createObjectURL(file);
  return {
    url: blobUrl,
    name: fileName,
    persisted: false,
    notice: 'Saved for this session only. Sign in and save your diary to keep this audio for published guest links.',
  };
}

export async function removeCreatorAudioFile(params: {
  previousUrl: string | null | undefined;
  creatorAccessToken: string | null;
  diaryId: string | null;
}): Promise<void> {
  const { previousUrl, creatorAccessToken, diaryId } = params;
  if (!previousUrl) return;
  if (previousUrl.startsWith('blob:')) {
    URL.revokeObjectURL(previousUrl);
    return;
  }
  const oldPath = extractSupabaseAudioPath(previousUrl, diaryId);
  if (oldPath && creatorAccessToken && diaryId) {
    await deleteCreatorAudio(creatorAccessToken, diaryId, oldPath).catch(() => {});
  }
}
