import { describe, expect, it } from 'vitest';
import { lrnDuplicateError, sameLearnerName } from '../lib/admission-duplicates';

describe('sameLearnerName', () => {
  it('ignores case, extra spaces and a middle name', () => {
    expect(sameLearnerName({ first_name: ' juan  carlo', last_name: 'DELA CRUZ' }, { first_name: 'Juan Carlo', last_name: 'Dela Cruz' })).toBe(true);
    expect(sameLearnerName({ first_name: 'Juan', last_name: 'Cruz' }, { first_name: 'Juana', last_name: 'Cruz' })).toBe(false);
  });
});

describe('lrnDuplicateError', () => {
  const applicant = { first_name: 'Juan', last_name: 'Dela Cruz' };
  it('no one else has the LRN: fine', () => {
    expect(lrnDuplicateError(applicant, [])).toBeNull();
  });
  it('same LRN + same name: duplicate application', () => {
    expect(lrnDuplicateError(applicant, [{ first_name: 'JUAN', last_name: 'dela cruz' }])).toBe(
      'An application or student record for Juan Dela Cruz with this LRN already exists. Please contact the school instead of applying again.'
    );
  });
  it('same LRN + different name: the LRN belongs to another learner', () => {
    expect(lrnDuplicateError(applicant, [{ first_name: 'Maria', last_name: 'Santos' }])).toBe(
      'This LRN is already used by another learner. Please check the LRN and try again.'
    );
  });
  it('a same-name match wins over a different-name one', () => {
    expect(lrnDuplicateError(applicant, [{ first_name: 'Maria', last_name: 'Santos' }, { first_name: 'Juan', last_name: 'Dela Cruz' }])).toMatch(/already exists/);
  });
});
