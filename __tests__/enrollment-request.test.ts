import { describe, expect, it } from 'vitest';
import { classesFromEntryQuarter } from '../lib/enrollment-request';

describe('classesFromEntryQuarter', () => {
  const classes = [
    { id: 'q1', quarter: '1' },
    { id: 'q2', quarter: 2 },
    { id: 'q3', quarter: '3' },
    { id: 'none', quarter: null },
  ];
  it('a regular enrollment (no entry quarter, or quarter 1) gets every subject of the section', () => {
    expect(classesFromEntryQuarter(classes, null).map((c) => c.id)).toEqual(['q1', 'q2', 'q3', 'none']);
    expect(classesFromEntryQuarter(classes, 1).map((c) => c.id)).toEqual(['q1', 'q2', 'q3', 'none']);
  });
  it('a mid-year transferee gets subjects from their entry quarter on, plus subjects with no quarter set', () => {
    expect(classesFromEntryQuarter(classes, 2).map((c) => c.id)).toEqual(['q2', 'q3', 'none']);
    expect(classesFromEntryQuarter(classes, '3').map((c) => c.id)).toEqual(['q3', 'none']);
  });
});
