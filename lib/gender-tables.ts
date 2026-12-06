import type { jsPDF } from 'jspdf';
import autoTable, { type RowInput, type UserOptions } from 'jspdf-autotable';
import { normalizeGender } from './gender';

export interface GenderedPerson {
  gender?: string | null;
  last_name?: string | null;
  first_name?: string | null;
}

const byName = (a: GenderedPerson, b: GenderedPerson) =>
  (a.last_name ?? '').trim().localeCompare((b.last_name ?? '').trim(), undefined, { sensitivity: 'base' }) ||
  (a.first_name ?? '').trim().localeCompare((b.first_name ?? '').trim(), undefined, { sensitivity: 'base' });

/**
 * Class-list order: Male, then Female, each alphabetical by last name, then first name.
 * Students with no gender on record come last under "Not specified" (only when there are any).
 * The sort is stable, so rows of the same student keep their incoming order (e.g. by date).
 */
export function groupByGender<T extends GenderedPerson>(rows: T[]): { label: string; rows: T[] }[] {
  const groups = [
    { label: 'Male', rows: rows.filter((r) => normalizeGender(r.gender) === 'Male') },
    { label: 'Female', rows: rows.filter((r) => normalizeGender(r.gender) === 'Female') },
    { label: 'Not specified', rows: rows.filter((r) => !normalizeGender(r.gender)) },
  ];
  return groups
    .filter((g) => g.label !== 'Not specified' || g.rows.length > 0)
    .map((g) => ({ ...g, rows: [...g.rows].sort(byName) }));
}

/** "Last, First" for alphabetical lists. */
export const lastFirst = (p: GenderedPerson) => [p.last_name, p.first_name].map((n) => n?.trim()).filter(Boolean).join(', ');

const cellText = (cell: unknown): string =>
  cell && typeof cell === 'object' && 'content' in cell ? String((cell as { content: unknown }).content ?? '') : String(cell ?? '');

/**
 * One set of column widths for every table in the PDF, sized from the header and ALL rows,
 * so the Male / Female / Not specified tables line up instead of each sizing to its own rows.
 * Widths the caller fixed (columnStyles[i].cellWidth) are kept; the rest share what is left.
 */
function sharedColumnWidths(doc: jsPDF, head: RowInput, body: RowInput[], options: Omit<UserOptions, 'body' | 'startY'>) {
  const margin = typeof options.margin === 'object' && options.margin ? (options.margin as { left?: number; right?: number }) : {};
  const available = doc.internal.pageSize.getWidth() - Number(margin.left ?? 14) - Number(margin.right ?? 14);
  const headCells = Array.isArray(head) ? head : Object.values(head);
  const styles = (options.columnStyles ?? {}) as Record<number, { cellWidth?: unknown }>;
  const fixed = headCells.map((_, i) => (typeof styles[i]?.cellWidth === 'number' ? (styles[i].cellWidth as number) : null));

  doc.setFontSize(9);
  const natural = headCells.map((h, i) => {
    const cells = [h, ...body.map((row) => (Array.isArray(row) ? row[i] : undefined))];
    return Math.max(...cells.flatMap((c) => cellText(c).split('\n')).map((line) => doc.getTextWidth(line))) + 4;
  });
  const free = available - fixed.reduce<number>((sum, w) => sum + (w ?? 0), 0);
  const flexible = natural.reduce((sum, w, i) => sum + (fixed[i] === null ? w : 0), 0) || 1;
  return Object.fromEntries(
    headCells.map((_, i) => [i, { ...(styles[i] as object), cellWidth: fixed[i] ?? (natural[i] * free) / flexible }])
  );
}

/**
 * Draws one titled table per gender group ("MALE (12)", "FEMALE (14)"), stacked down the page.
 * toBody gets each group's sorted rows, so numbering restarts at 1 in every table.
 */
export function drawGenderTables<T extends GenderedPerson>(
  doc: jsPDF,
  rows: T[],
  startY: number,
  toBody: (rows: T[]) => RowInput[],
  options: Omit<UserOptions, 'body' | 'startY'>
) {
  let y = startY;
  const head = (options.head as RowInput[] | undefined)?.[0] ?? [];
  const columns = Array.isArray(head) ? head.length : 1;
  const columnStyles = sharedColumnWidths(doc, head, toBody(rows), options);
  const left = typeof options.margin === 'object' && options.margin && 'left' in options.margin ? Number(options.margin.left) : 14;
  for (const group of groupByGender(rows)) {
    if (y > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      y = 15;
    }
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    // Colored headings: blue for the boys' table, pink for the girls'
    if (group.label === 'Male') doc.setTextColor(37, 99, 235);
    if (group.label === 'Female') doc.setTextColor(219, 39, 119);
    doc.text(`${group.label.toUpperCase()} (${group.rows.length})`, left, y + 4);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    autoTable(doc, {
      ...options,
      columnStyles,
      startY: y + 6,
      body: group.rows.length ? toBody(group.rows) : [[{ content: 'None', colSpan: columns, styles: { halign: 'center', textColor: 150 } }]],
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 8;
  }
}
