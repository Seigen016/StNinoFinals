import { nameCase } from './person';

type Name = { first_name: string | null; last_name: string | null };

const key = (s: string | null) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Same learner by name: first and last name equal, ignoring case and extra spaces. */
export function sameLearnerName(a: Name, b: Name): boolean {
  return key(a.first_name) === key(b.first_name) && key(a.last_name) === key(b.last_name);
}

/**
 * One LRN = one learner. `others` are the students and active (not rejected) applications
 * that already have the applicant's LRN. Same name = the same child applying again;
 * different name = the LRN belongs to someone else (usually a typo). Both are refused.
 */
export function lrnDuplicateError(applicant: Name, others: Name[]): string | null {
  if (others.length === 0) return null;
  if (others.some((o) => sameLearnerName(applicant, o))) {
    const name = nameCase(`${applicant.first_name ?? ''} ${applicant.last_name ?? ''}`.trim());
    return `An application or student record for ${name} with this LRN already exists. Please contact the school instead of applying again.`;
  }
  return 'This LRN is already used by another learner. Please check the LRN and try again.';
}
