import { describe, expect, it } from 'vitest';
import { GRADE_LEVELS, gradeRank, lowerGradeError, normalizeGradeLevel, highestGrade } from '../lib/grade-levels';

describe('grade levels', () => {
  it('Kinder first, then Grade 1-12', () => {
    expect(GRADE_LEVELS[0]).toBe('Kinder');
    expect(GRADE_LEVELS).toHaveLength(13);
    expect(GRADE_LEVELS[12]).toBe('Grade 12');
  });

  it('normalizes stored variants to canonical values', () => {
    expect(normalizeGradeLevel('kindergarten')).toBe('Kinder');
    expect(normalizeGradeLevel('KINDER')).toBe('Kinder');
    expect(normalizeGradeLevel('grade1')).toBe('Grade 1');
    expect(normalizeGradeLevel(' Grade 12 ')).toBe('Grade 12');
    expect(normalizeGradeLevel('')).toBeNull();
    expect(normalizeGradeLevel(null)).toBeNull();
    expect(normalizeGradeLevel('College')).toBe('College'); // unknown passes through
  });
});

describe('enrolling into a lower grade', () => {
  it('ranks Kinder < Grade 1 < Grade 12; unknown values have no rank', () => {
    expect(gradeRank('Kinder')).toBeLessThan(gradeRank('grade1'));
    expect(gradeRank('Grade 12')).toBe(12);
    expect(gradeRank('College')).toBe(-1);
    expect(gradeRank(null)).toBe(-1);
  });
  it('blocks a lower grade, allows the same grade (repeaters) and higher', () => {
    expect(lowerGradeError('Grade 1', ['Grade 3'])).toBe('This student is already in Grade 3, so they cannot enroll in a lower grade (Grade 1).');
    expect(lowerGradeError('Kinder', ['grade1'])).toBe('This student is already in Grade 1, so they cannot enroll in a lower grade (Kinder).');
    expect(lowerGradeError('Grade 3', ['Grade 3'])).toBeNull();
    expect(lowerGradeError('Grade 4', ['Grade 3', 'Grade 2'])).toBeNull();
  });
  it('uses the highest known grade, and ignores blanks/unknowns', () => {
    expect(lowerGradeError('Grade 4', ['Grade 2', 'Grade 5', null, ''])).toBe('This student is already in Grade 5, so they cannot enroll in a lower grade (Grade 4).');
    expect(lowerGradeError('Grade 1', [null, '', 'College'])).toBeNull();
    expect(lowerGradeError('College', ['Grade 5'])).toBeNull();
  });
});

describe('highestGrade', () => {
  it('picks the highest of the record grade and approved enrollments', () => {
    expect(highestGrade(['Grade 3', 'grade 4', null])).toBe('Grade 4');
    expect(highestGrade(['Kinder'])).toBe('Kinder');
    expect(highestGrade([null, undefined, ''])).toBeNull();
  });
});
