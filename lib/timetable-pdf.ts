import type { jsPDF } from 'jspdf';
import autoTable, { type CellInput } from 'jspdf-autotable';
import { blockLines, buildTimetable, shortTime, TIMETABLE_DAY_NAMES, timetableColors, type TimetableEntry } from './timetable';

export interface ScheduleOfClassesPdf {
  schoolYear?: string;
  /** e.g. [['Teacher', 'Juan Dela Cruz']] or [['Student', …], ['Grade', …], ['Section', …]] */
  info: [string, string][];
  entries: TimetableEntry[];
  legend: { head: string[]; rows: string[][] };
}

/**
 * The school's printed "Schedule of Classes" on one A4 portrait page: header, info block,
 * the weekly grid (same layout as the on-screen ScheduleGrid) and the course legend.
 */
function drawScheduleOfClasses(doc: jsPDF, { schoolYear, info, entries, legend }: ScheduleOfClassesPdf) {
  const center = doc.internal.pageSize.getWidth() / 2;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
  doc.text('STO. NIÑO DE PRAGA ACADEMY', center, 15, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text('OF LA PAZ HOMES II, INC.', center, 20, { align: 'center' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text('SCHEDULE OF CLASSES', center, 30, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  if (schoolYear) doc.text(`School Year ${schoolYear}`, center, 35, { align: 'center' });

  let y = 44;
  doc.setFontSize(10);
  for (const [label, value] of info) {
    doc.setFont('helvetica', 'normal'); doc.text(label, 14, y);
    doc.text(':', 34, y);
    doc.setFont('helvetica', 'bold'); doc.text(value || '—', 38, y);
    y += 5;
  }

  const { days, rows } = buildTimetable(entries);
  const colorOf = timetableColors(entries);
  const body: CellInput[][] = rows.map((row) => [
    shortTime(row.start),
    shortTime(row.end),
    ...row.cells.flatMap((cell): CellInput[] => {
      if (cell && 'coveredBy' in cell) return []; // spanned by a cell above
      if (!cell) return [''];
      return [{
        content: blockLines(cell).join('\n'),
        rowSpan: cell.span,
        styles: { fillColor: colorOf(cell.entries[0].colorKey), fontStyle: 'bold', halign: 'center', valign: 'middle' },
      }];
    }),
  ]);
  const dayWidth = (doc.internal.pageSize.getWidth() - 28 - 24) / days.length;
  autoTable(doc, {
    startY: y + 2,
    head: [[{ content: 'TIME', colSpan: 2 }, ...days.map((d) => TIMETABLE_DAY_NAMES[d].toUpperCase())]],
    body: body.length ? body : [[{ content: 'No scheduled classes', colSpan: days.length + 2, styles: { halign: 'center' } }]],
    theme: 'grid',
    // 2 text lines fit one half-hour row, so every row has the same height
    styles: { fontSize: 6, cellPadding: 0.6, lineColor: [60, 60, 60], lineWidth: 0.2, textColor: [20, 20, 20], minCellHeight: 6.2 },
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 12, halign: 'center' },
      ...Object.fromEntries(days.map((_, i) => [i + 2, { cellWidth: dayWidth }])),
    },
    margin: { left: 14, right: 14 },
    rowPageBreak: 'avoid',
  });

  if (legend.rows.length) {
    autoTable(doc, {
      startY: ((doc as any).lastAutoTable?.finalY ?? y) + 6,
      head: [legend.head],
      body: legend.rows,
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 0.8 },
      headStyles: { fontStyle: 'bold', fontSize: 9 },
      margin: { left: 14, right: 14 },
    });
  }
}

/** Builds the A4 "Schedule of Classes" PDF and downloads it. */
export async function downloadScheduleOfClasses(fileName: string, options: ScheduleOfClassesPdf) {
  const { default: JsPDF } = await import('jspdf');
  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawScheduleOfClasses(doc, options);
  doc.save(fileName);
}
