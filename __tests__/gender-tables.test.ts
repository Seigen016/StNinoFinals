import { describe, expect, it } from 'vitest';
import { groupByGender, lastFirst } from '../lib/gender-tables';

describe('groupByGender', () => {
  const rows = [
    { first_name: 'Ana', last_name: 'Cruz', gender: 'Female' },
    { first_name: 'Ben', last_name: 'abad', gender: 'male' },
    { first_name: 'Carl', last_name: 'Abad', gender: 'M' },
    { first_name: 'Dina', last_name: 'Bautista', gender: 'F' },
    { first_name: 'Eli', last_name: 'Zamora', gender: null },
  ];

  it('lists males then females, each alphabetical by last name then first name', () => {
    const groups = groupByGender(rows);
    expect(groups.map((g) => g.label)).toEqual(['Male', 'Female', 'Not specified']);
    expect(groups[0].rows.map(lastFirst)).toEqual(['abad, Ben', 'Abad, Carl']);
    expect(groups[1].rows.map(lastFirst)).toEqual(['Bautista, Dina', 'Cruz, Ana']);
    expect(groups[2].rows.map(lastFirst)).toEqual(['Zamora, Eli']);
  });

  it('ignores stray spaces in stored names', () => {
    expect(lastFirst({ last_name: 'Aliswag ', first_name: ' John' })).toBe('Aliswag, John');
  });

  it('keeps empty Male/Female tables but drops an empty "Not specified"', () => {
    const groups = groupByGender([{ first_name: 'Ana', last_name: 'Cruz', gender: 'Female' }]);
    expect(groups.map((g) => [g.label, g.rows.length])).toEqual([['Male', 0], ['Female', 1]]);
  });

  it('keeps the incoming order of rows for the same student (e.g. by date)', () => {
    const scans = [
      { last_name: 'Cruz', first_name: 'Ana', gender: 'Female', day: 1 },
      { last_name: 'Abad', first_name: 'Ben', gender: 'Female', day: 1 },
      { last_name: 'Cruz', first_name: 'Ana', gender: 'Female', day: 2 },
    ];
    expect(groupByGender(scans)[1].rows.map((r) => `${r.last_name}${r.day}`)).toEqual(['Abad1', 'Cruz1', 'Cruz2']);
  });
});
