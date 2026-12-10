// Canonical grade_level values. Store and compare only these strings.
export const GRADE_LEVELS: readonly string[] = [
  'Kinder',
  ...Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`),
];

/** "kindergarten" → "Kinder", "grade1" → "Grade 1"; unknown values pass through trimmed. */
export function normalizeGradeLevel(v: string | null | undefined): string | null {
  const s = (v ?? '').trim();
  if (!s) return null;
  if (/^kinder(garten)?$/i.test(s)) return 'Kinder';
  const m = s.match(/^grade\s*(\d+)$/i);
  return m ? `Grade ${parseInt(m[1], 10)}` : s;
}

/** Position in GRADE_LEVELS (Kinder = 0 … Grade 12 = 12), or -1 for an unknown value. */
export function gradeRank(v: string | null | undefined): number {
  const g = normalizeGradeLevel(v);
  return g ? GRADE_LEVELS.indexOf(g) : -1;
}

/**
 * A student may not enroll in a grade below the highest grade they already have
 * (their current grade or any approved enrollment). Same grade is fine (repeaters).
 */
export function lowerGradeError(requested: string, knownGrades: (string | null | undefined)[]): string | null {
  const want = gradeRank(requested);
  if (want === -1) return null;
  const highest = gradeRank(highestGrade(knownGrades));
  if (highest <= want) return null;
  return `This student is already in ${GRADE_LEVELS[highest]}, so they cannot enroll in a lower grade (${GRADE_LEVELS[want]}).`;
}

/** The highest of the student's known grades (current grade, approved enrollments), or null. */
export function highestGrade(knownGrades: (string | null | undefined)[]): string | null {
  const rank = Math.max(-1, ...knownGrades.map(gradeRank));
  return rank >= 0 ? GRADE_LEVELS[rank] : null;
}
