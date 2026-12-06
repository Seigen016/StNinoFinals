import { gradeAverage, PASSING_GRADE, type GradeSummaryRow } from '@/lib/grades';

const failing = (g: number | null) => g !== null && g < PASSING_GRADE;

/**
 * One school year's report card: each subject's Q1-Q4, final grade and remarks, plus the
 * general average. Rows come from summarizeGrades (lib/grades). Used by the student
 * Reports page and the guardian portal so both show grades the same way.
 */
export function ReportCardTable({ rows }: { rows: GradeSummaryRow[] }) {
  const generalAverage = gradeAverage(rows.map((r) => r.average).filter((a): a is number => a !== null));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs text-gray-500">
          <tr>
            <th className="px-4 py-2 font-medium">Subject</th>
            {[1, 2, 3, 4].map((q) => (
              <th key={q} className="px-3 py-2 font-medium text-center">Q{q}</th>
            ))}
            <th className="px-3 py-2 font-medium text-center">Final</th>
            <th className="px-4 py-2 font-medium text-right">Remarks</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r) => (
            <tr key={r.subject}>
              <td className="px-4 py-2.5 text-gray-900">{r.subject}</td>
              {([1, 2, 3, 4] as const).map((q) => (
                <td key={q} className="px-3 py-2.5 text-center tabular-nums text-gray-700">{r.quarters[q] ?? '—'}</td>
              ))}
              <td className={`px-3 py-2.5 text-center tabular-nums font-semibold ${failing(r.average) ? 'text-red-700' : 'text-gray-900'}`}>
                {r.average ?? '—'}
              </td>
              <td className={`px-4 py-2.5 text-right text-xs font-medium ${failing(r.average) ? 'text-red-700' : 'text-gray-600'}`}>
                {r.average === null ? '—' : failing(r.average) ? 'Failed' : 'Passed'}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-gray-200 bg-gray-50">
          <tr>
            <td className="px-4 py-2.5 font-semibold text-gray-900" colSpan={5}>General average</td>
            <td className={`px-3 py-2.5 text-center tabular-nums font-bold ${failing(generalAverage) ? 'text-red-700' : 'text-gray-900'}`}>
              {generalAverage ?? '—'}
            </td>
            <td className="px-4 py-2.5 text-right text-xs font-semibold text-gray-700">
              {generalAverage === null ? '' : failing(generalAverage) ? 'Failed' : 'Passed'}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
