'use client';

import { ReportCardTable } from '@/components/grades/report-card-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useActiveSchoolYear } from '@/hooks/use-active-school-year';
import { defaultSchoolYear, gradeAverage, PASSING_GRADE, reportRows, summarizeGrades } from '@/lib/grades';
import { useMemo, useState } from 'react';

interface ApprovedGrade {
  subject: string;
  grade: string | number;
  quarter: number | null;
  school_year: string | null;
}

/** One quarter's grades: subject, grade, remarks and the quarter's general average. */
function QuarterGradesTable({ grades, year, quarter }: { grades: ApprovedGrade[]; year: string; quarter: number }) {
  const rows = reportRows(grades, year, quarter);
  if (rows.length === 0) return <p className="text-center py-8 text-gray-400">No approved grades for Quarter {quarter} yet.</p>;
  const average = gradeAverage(rows.map((r) => r.grade));
  const failing = (g: number | null) => g !== null && g < PASSING_GRADE;
  return (
    <table className="w-full text-sm">
      <thead className="bg-gray-50 text-left text-xs text-gray-500">
        <tr>
          <th className="px-4 py-2 font-medium">Subject</th>
          <th className="px-3 py-2 font-medium text-center">Q{quarter} grade</th>
          <th className="px-4 py-2 font-medium text-right">Remarks</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {rows.map((r) => (
          <tr key={r.subject}>
            <td className="px-4 py-2.5 text-gray-900">{r.subject}</td>
            <td className={`px-3 py-2.5 text-center tabular-nums font-semibold ${failing(r.grade) ? 'text-red-700' : 'text-gray-900'}`}>{r.grade}</td>
            <td className={`px-4 py-2.5 text-right text-xs font-medium ${failing(r.grade) ? 'text-red-700' : 'text-gray-600'}`}>
              {failing(r.grade) ? 'Failed' : 'Passed'}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot className="border-t-2 border-gray-200 bg-gray-50">
        <tr>
          <td className="px-4 py-2.5 font-semibold text-gray-900">General average</td>
          <td className={`px-3 py-2.5 text-center tabular-nums font-bold ${failing(average) ? 'text-red-700' : 'text-gray-900'}`}>
            {average === null ? '—' : Math.round(average)}
          </td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
}

/**
 * A child's approved grades for one school year at a time, the same report card the
 * student sees in their Reports page. Opens on the current year; past years and a single
 * quarter can be picked from the lists.
 */
export function ChildGradesCard({ grades, title = 'Grades' }: { grades: ApprovedGrade[]; title?: string }) {
  const activeYear = useActiveSchoolYear();
  const [pickedYear, setPickedYear] = useState<string | null>(null);
  const [quarter, setQuarter] = useState('all');

  const years = useMemo(
    () => [...new Set(grades.map((g) => g.school_year).filter(Boolean) as string[])].sort().reverse(),
    [grades]
  );
  const year = pickedYear && years.includes(pickedYear) ? pickedYear : defaultSchoolYear(years, activeYear);
  const rows = useMemo(() => summarizeGrades(grades, year), [grades, year]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-red-800">{title}</CardTitle>
          <CardDescription>Approved grades, one school year at a time</CardDescription>
        </div>
        {years.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Select value={year} onValueChange={setPickedYear}>
              <SelectTrigger className="w-56 h-8 text-sm" aria-label="School year">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={y}>
                    S.Y. {y}
                    {y === activeYear ? ' (current)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={quarter} onValueChange={setQuarter}>
              <SelectTrigger className="w-36 h-8 text-sm" aria-label="Grading period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All quarters</SelectItem>
                {[1, 2, 3, 4].map((q) => (
                  <SelectItem key={q} value={String(q)}>Quarter {q}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        {rows.length === 0 ? (
          <p className="text-center py-8 text-gray-400">No approved grades yet.</p>
        ) : quarter === 'all' ? (
          <ReportCardTable rows={rows} />
        ) : (
          <QuarterGradesTable grades={grades} year={year} quarter={Number(quarter)} />
        )}
      </CardContent>
    </Card>
  );
}
