'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GRADE_LEVELS, gradeRank } from '@/lib/grade-levels';

/**
 * Grade level picker for enrollment. Grades below the student's current grade can't be
 * picked (same rule the server enforces): they are greyed out and labelled why.
 */
export function GradeLevelSelect({
  id,
  value,
  onChange,
  currentGrade,
}: {
  id?: string;
  value: string;
  onChange: (grade: string) => void;
  /** Highest grade the student already has (see highestGrade), or null for a new student. */
  currentGrade: string | null;
}) {
  const floor = gradeRank(currentGrade);
  return (
    <>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Select grade level" />
        </SelectTrigger>
        <SelectContent>
          {GRADE_LEVELS.map((g) => {
            const below = floor >= 0 && gradeRank(g) < floor;
            return (
              <SelectItem key={g} value={g} disabled={below}>
                {g}
                {below && <span className="ml-2 text-xs">· not allowed</span>}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      {currentGrade && (
        <p className="text-xs text-gray-500">
          Already in {currentGrade}, so grade levels below {currentGrade} can&apos;t be selected.
        </p>
      )}
    </>
  );
}
