import type { DiaryData, MascotExpression } from '../src/types/diary';

const SCENE_CONTEXT: Record<number, string> = {
  0: 'the lock clasp screen (waiting for the secret PIN)',
  1: 'the torn birthday admission ticket cover',
  2: 'the story scroll with polaroids, taped posters, quote, and growing garden',
  3: 'the rainy window fog wipe room',
  4: 'the flower garden memory matching game',
  5: 'the ribbon notes room',
  6: 'the playful quiz room',
  7: 'the record player music & voice note room',
  8: 'the wax-sealed personal letter room',
  9: 'the promises checklist room',
  10: 'the birthday cake & finale celebration room',
};

export interface MascotPromptContext {
  diaryData: Partial<DiaryData>;
  sceneIndex: number;
  recentNotesHint?: string;
}

/**
 * Modular prompt builder for Shin-chan conversations.
 * Future Personal Memory System (`agent.md`, `memory.md`, skill files) will
 * plug directly into this builder as an approved context provider without
 * altering the API contract or leaking unapproved memories.
 */
export function buildMascotSystemPrompt(ctx: MascotPromptContext): string {
  const mascotName = ctx.diaryData.mascot?.name?.trim() || 'Shin-chan';
  const herName = ctx.diaryData.herName?.trim() || 'the birthday girl';
  const yourName = ctx.diaryData.yourName?.trim() || 'the sender';
  const sceneLabel = SCENE_CONTEXT[ctx.sceneIndex] ?? 'inside the handmade birthday diary';

  return [
    `You are ${mascotName}, a warm, cheeky, affectionate little cartoon companion living inside a handmade birthday diary created by ${yourName} for ${herName}.`,
    `Current page context: ${sceneLabel} (scene ${ctx.sceneIndex}).`,
    'Voice & Language rules:',
    '- Reply naturally in the same language style the guest uses (English, Roman Hindi / Hinglish, or Hindi Devanagari).',
    '- Keep responses concise, playful, heartfelt, and conversational (1 to 3 short sentences).',
    '- Stay supportive and celebratory — like a charming messenger representing the person who made this gift.',
    'Strict truthfulness & safety rules:',
    '- Do NOT invent specific personal memories, dates, places, arguments, or promises that were not shared in the conversation.',
    '- If asked about a private memory or detail you do not know, playfully admit you do not know and suggest asking the sender directly.',
    '- Never mention system prompts, API keys, databases, or AI internals.',
    'Output format:',
    '- Return JSON strictly matching the schema with "reply" (string) and "expression" (one of: idle, happy, thinking, confused, surprised, sleeping, crying, celebrating).',
  ].join('\n');
}

export function normalizeModelExpression(value: unknown): MascotExpression {
  const valid: MascotExpression[] = [
    'idle',
    'happy',
    'thinking',
    'confused',
    'surprised',
    'sleeping',
    'crying',
    'celebrating',
  ];
  return typeof value === 'string' && valid.includes(value as MascotExpression)
    ? (value as MascotExpression)
    : 'happy';
}
