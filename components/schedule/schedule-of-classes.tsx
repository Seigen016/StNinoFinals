'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { blockLines, buildTimetable, shortTime, TIMETABLE_DAY_NAMES, timetableColors, type ClassSchedule, type TimetableEntry } from '@/lib/timetable';
import { useAlert } from '@/lib/use-alert';
import { Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const rgb = ([r, g, b]: [number, number, number]) => `rgb(${r} ${g} ${b})`;

/**
 * The school's "Schedule of Classes" grid, kept compact so the whole week fits on screen:
 * time rows on the left, a column per day, each class one colored cell spanning its time.
 */
export function ScheduleGrid({ entries }: { entries: TimetableEntry[] }) {
  const { days, rows } = useMemo(() => buildTimetable(entries), [entries]);
  const colorOf = useMemo(() => timetableColors(entries), [entries]);
  // Today's column is highlighted; read in the browser (local time), not during server render
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(['Su', 'M', 'T', 'W', 'Th', 'F', 'Sa'][new Date().getDay()]), []);
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] table-fixed border-collapse text-[11px] leading-tight">
        <thead>
          <tr className="bg-gray-100 text-gray-700">
            <th colSpan={2} className="w-20 border border-gray-300 py-1 font-semibold uppercase tracking-wide">Time</th>
            {days.map((d) => (
              <th
                key={d}
                className={`border border-gray-300 py-1 font-semibold uppercase tracking-wide ${d === today ? 'bg-red-800 text-white' : ''}`}
              >
                {TIMETABLE_DAY_NAMES[d]}
                {d === today && <span className="ml-1 font-normal normal-case">(today)</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.start} className="h-6">
              <td className="border border-gray-300 px-1 text-center tabular-nums text-gray-500">{shortTime(row.start)}</td>
              <td className="border border-gray-300 px-1 text-center tabular-nums text-gray-500">{shortTime(row.end)}</td>
              {row.cells.map((cell, i) => {
                if (cell && 'coveredBy' in cell) return null;
                if (!cell) return <td key={i} className="border border-gray-300" />;
                const title = cell.entries.map((e) => e.lines.join(' · ')).join('\n');
                return (
                  <td
                    key={i}
                    rowSpan={cell.span}
                    title={title}
                    className="border border-gray-300 px-1 text-center align-middle leading-[11px]"
                    style={{ backgroundColor: rgb(colorOf(cell.entries[0].colorKey)) }}
                  >
                    {blockLines(cell).map((line, j) => (
                      <div key={j} className={`truncate ${j === 0 ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                        {line}
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Course Code / Course Title / …" key under the grid, as on the printed schedule. */
export function ScheduleLegend({ head, rows }: { head: string[]; rows: string[][] }) {
  if (rows.length === 0) return null;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-gray-500">
          {head.map((h) => (
            <th key={h} className="py-1 pr-4 font-semibold underline underline-offset-2">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="text-gray-800">
            {r.map((value, j) => (
              <td key={j} className="py-0.5 pr-4">{value}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * A titled card with the week's grid, the course legend and a Download PDF button.
 * Used by every schedule page (student, guardian, teacher) so they look the same.
 */
export function ScheduleOfClassesCard({
  title,
  description,
  schedule,
  loading = false,
  error,
  emptyText = 'No class schedule yet.',
  pdf,
}: {
  title: string;
  description?: string;
  schedule: ClassSchedule | null;
  loading?: boolean;
  error?: string;
  emptyText?: string;
  /** File name and the info lines printed above the grid (e.g. Student / Grade / Section). */
  pdf: { fileName: string; info: [string, string][] };
}) {
  const { showAlert } = useAlert();
  const [downloading, setDownloading] = useState(false);
  const hasClasses = !!schedule && schedule.entries.length > 0;

  const download = async () => {
    if (!schedule) return;
    setDownloading(true);
    try {
      const { downloadScheduleOfClasses } = await import('@/lib/timetable-pdf');
      await downloadScheduleOfClasses(pdf.fileName, { ...schedule, info: pdf.info });
    } catch {
      showAlert({ message: 'We could not create the PDF. Please try again.', type: 'error' });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card className="bg-white border border-gray-200">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {hasClasses && (
          <Button variant="outline" size="sm" onClick={download} disabled={downloading}>
            <Download className="w-4 h-4 mr-1.5" />
            {downloading ? 'Preparing…' : 'Download PDF'}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <p className="text-sm text-red-700">{error}</p>
        ) : loading || !schedule ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-red-800 border-t-transparent" />
          </div>
        ) : !hasClasses ? (
          <p className="text-center py-3 text-sm text-gray-500">{emptyText}</p>
        ) : (
          <>
            <ScheduleGrid entries={schedule.entries} />
            <ScheduleLegend head={schedule.legend.head} rows={schedule.legend.rows} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
