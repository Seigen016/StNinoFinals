import { describe, expect, it } from 'vitest';
import { blockLines, buildTimetable, classSchedule, shortTime, TIMETABLE_COLORS, timetableColors, type TimetableEntry } from '../lib/timetable';

const entry = (day: string, start: string, end: string, code = 'X'): TimetableEntry => ({
  day, start, end, lines: [code], colorKey: code,
});

describe('buildTimetable', () => {
  it('always runs 6:00 AM to 6:00 PM in 30-minute rows, even with few classes', () => {
    const t = buildTimetable([entry('M', '08:30', '10:00', 'A'), entry('W', '13:00', '14:30', 'B')]);
    expect(t.rows[0].start).toBe('06:00');
    expect(t.rows.at(-1)!.end).toBe('18:00');
    expect(t.rows).toHaveLength(24);
    expect(t.days).toEqual(['M', 'T', 'W', 'Th', 'F']); // no Saturday column when nothing is on it
  });

  it('stretches past 6:00 PM only when a class runs later', () => {
    const t = buildTimetable([entry('F', '17:30', '18:30')]);
    expect(t.rows.at(-1)!.end).toBe('19:00');
  });

  it('places a class as one cell spanning its rows', () => {
    const t = buildTimetable([entry('M', '08:30', '10:00', 'A')]);
    const row = t.rows.findIndex((r) => r.start === '08:30');
    const block = t.rows[row].cells[0];
    expect(block && 'span' in block ? block.span : 0).toBe(3);
    expect(t.rows[row + 1].cells[0]).toEqual({ coveredBy: block });
    expect(t.rows[row - 1].cells[0]).toBeNull(); // 8:00-8:30 is free
  });

  it('keeps 30-minute rows for an off-half-hour class and shows its exact time; adds Saturday when used', () => {
    const t = buildTimetable([entry('Sa', '09:00', '09:15', 'HTM')]);
    expect(t.days.at(-1)).toBe('Sa');
    expect(t.rows).toHaveLength(24);
    const block = t.rows.find((r) => r.start === '09:00')!.cells.at(-1);
    expect(block && 'entries' in block ? block.entries[0].lines : []).toEqual(['HTM', '9:00-9:15']);
  });

  it('never drops an overlapping class: it is listed in the cell already there', () => {
    const t = buildTimetable([entry('T', '08:00', '09:00', 'A'), entry('T', '08:30', '09:30', 'B')]);
    const block = t.rows.find((r) => r.start === '08:00')!.cells[1];
    expect(block && 'entries' in block ? block.entries.map((e) => e.colorKey) : []).toEqual(['A', 'B']);
  });

  it('still shows the empty 6:00 AM to 6:00 PM grid when nothing is scheduled', () => {
    const t = buildTimetable([]);
    expect(t.rows).toHaveLength(24);
    expect(t.rows.every((r) => r.cells.every((c) => c === null))).toBe(true);
  });
});

describe('shortTime', () => {
  it('prints 12-hour times like the printed schedule', () => {
    expect(['07:00', '12:30', '13:00'].map(shortTime)).toEqual(['7:00', '12:30', '1:00']);
  });
});

describe('timetableColors', () => {
  it('gives each subject in a schedule its own color, the same color every day', () => {
    const colorOf = timetableColors([entry('M', '08:00', '09:00', 'A'), entry('T', '08:00', '09:00', 'B'), entry('W', '08:00', '09:00', 'A')]);
    expect(colorOf('A')).toEqual(TIMETABLE_COLORS[0]);
    expect(colorOf('B')).toEqual(TIMETABLE_COLORS[1]);
  });
});

describe('classSchedule', () => {
  const classes = [
    { code: 'FIL', name: 'Filipino', gradeLevel: 'Grade 1', section: 'Courteous', room: 'Room 103', teacher: 'Ana Cruz', schoolYear: '2026-2027', schedule: JSON.stringify([{ day: 'M', start: '08:00', end: '09:00' }]) },
    { code: 'PE', name: 'P.E.', schedule: null }, // no time set yet: left out
  ];

  it('student view: code, room, instructor; legend lists the instructor', () => {
    const s = classSchedule(classes, 'student');
    expect(s.entries).toEqual([{ day: 'M', start: '08:00', end: '09:00', lines: ['FIL', 'Room 103', 'Ana Cruz'], colorKey: 'FIL' }]);
    expect(s.legend).toEqual({ head: ['Course Code', 'Course Title', 'Instructor'], rows: [['FIL', 'Filipino', 'Ana Cruz']] });
    expect(s.schoolYear).toBe('2026-2027');
  });

  it('teacher view: code, grade & section, room', () => {
    const s = classSchedule(classes, 'teacher');
    expect(s.entries[0].lines).toEqual(['FIL', 'Grade 1 Courteous', 'Room 103']);
    expect(s.legend.rows).toEqual([['FIL', 'Filipino', 'Grade 1 Courteous', 'Room 103']]);
  });
});

describe('blockLines', () => {
  it('shows 2 lines per half-hour row so rows keep one height', () => {
    const t = buildTimetable([
      { day: 'M', start: '08:00', end: '08:30', lines: ['FIL', 'Room 103', 'Ana Cruz'], colorKey: 'FIL' },
      { day: 'T', start: '08:00', end: '09:00', lines: ['MATH', 'Room 104', 'Ben Abad'], colorKey: 'MATH' },
    ]);
    const row = t.rows.find((r) => r.start === '08:00')!;
    const [mon, tue] = row.cells as any[];
    expect(blockLines(mon)).toEqual(['FIL', 'Room 103']);
    expect(blockLines(tue)).toEqual(['MATH', 'Room 104', 'Ben Abad']);
  });
});
