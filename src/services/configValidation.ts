import type { DiaryData } from '../types/diary';

export interface DiaryValidationIssue {
  field: string;
  step: number;
  message: string;
  severity: 'error' | 'warning';
}

export function validateDiaryConfig(data: DiaryData): DiaryValidationIssue[] {
  const issues: DiaryValidationIssue[] = [];

  if (!data.herName.trim()) {
    issues.push({
      field: 'herName',
      step: 0,
      message: 'Recipient name is blank (defaults will display "you").',
      severity: 'warning',
    });
  }
  if (!data.yourName.trim()) {
    issues.push({
      field: 'yourName',
      step: 0,
      message: 'Sender name is blank.',
      severity: 'warning',
    });
  }

  const cleanPin = (data.pin || '').replace(/\D/g, '');
  if (cleanPin.length !== data.pinLength) {
    issues.push({
      field: 'pin',
      step: 1,
      message: `PIN must be exactly ${data.pinLength} digits (currently ${cleanPin.length}).`,
      severity: 'error',
    });
  }

  if (data.photos.length === 0) {
    issues.push({
      field: 'photos',
      step: 2,
      message: 'No polaroids added — memory matching room will use a quick skip.',
      severity: 'warning',
    });
  }

  const nonEmptyNotes = data.notes.filter((n) => n.trim().length > 0);
  if (nonEmptyNotes.length === 0) {
    issues.push({
      field: 'notes',
      step: 4,
      message: 'Ribbon notes are empty — add at least one sweet reason.',
      severity: 'warning',
    });
  }

  if (data.quizEnabled !== false) {
    if (data.quiz.length === 0) {
      issues.push({
        field: 'quiz',
        step: 4,
        message: 'Quiz has no questions — guests can skip straight past it.',
        severity: 'warning',
      });
    } else {
      const emptyQuestionIdx = data.quiz.findIndex((q) => !q.question.trim());
      if (emptyQuestionIdx >= 0) {
        issues.push({
          field: 'quiz',
          step: 4,
          message: `Quiz question ${emptyQuestionIdx + 1} is empty.`,
          severity: 'warning',
        });
      }
    }
  }

  if (!data.letter.trim()) {
    issues.push({
      field: 'letter',
      step: 4,
      message: 'The personal letter is empty.',
      severity: 'warning',
    });
  }

  return issues;
}
