import { isSeniorHigh } from './academic-period';
import { lowerGradeError } from './grade-levels';
import { normalizeSchoolYear } from './school-year';
import type { getSupabaseAdmin } from './supabaseAdmin';

type Supabase = ReturnType<typeof getSupabaseAdmin>;

/**
 * Shared checks for a new enrollment request (student or parent submitted).
 * Returns an error message, or the section to pre-fill: the one admin assigned
 * on this student's last approved request for the same grade and school year,
 * so quarter 2-4 re-enrollments carry the quarter 1 section and admin only
 * verifies it.
 */
export async function prepareEnrollmentRequest(
  supabase: Supabase,
  input: { studentId: string; gradeLevel: string; strand?: string | null; schoolYear: string }
): Promise<{ error: string } | { assignedSectionId: string | null }> {
  if (isSeniorHigh(input.gradeLevel) && !input.strand) {
    return { error: 'Please select a strand for Senior High School.' };
  }

  // No enrolling into a lower grade than the student already has (e.g. Grade 3 -> Grade 1)
  const [{ data: student }, { data: approved }] = await Promise.all([
    supabase.from('users').select('grade_level').eq('id', input.studentId).maybeSingle(),
    supabase.from('enrollment_requests').select('grade_level').eq('student_id', input.studentId).eq('status', 'approved'),
  ]);
  const lower = lowerGradeError(input.gradeLevel, [student?.grade_level, ...(approved ?? []).map((r) => r.grade_level)]);
  if (lower) return { error: lower };

  const { data: previous } = await supabase
    .from('enrollment_requests')
    .select('assigned_section_id, section:sections!enrollment_requests_assigned_section_id_fkey(is_active, strand)')
    .eq('student_id', input.studentId)
    .eq('status', 'approved')
    .eq('grade_level', input.gradeLevel)
    .eq('school_year', normalizeSchoolYear(input.schoolYear))
    .not('assigned_section_id', 'is', null)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const section: any = Array.isArray((previous as any)?.section) ? (previous as any).section[0] : (previous as any)?.section;
  const usable =
    previous?.assigned_section_id &&
    section?.is_active !== false &&
    (!section?.strand || !input.strand || section.strand === input.strand);

  return { assignedSectionId: usable ? previous!.assigned_section_id : null };
}

/**
 * Subjects a student joins from a given entry quarter: a mid-year transferee entering in
 * Q3 skips Q1-Q2 subjects. Subjects with no quarter set are always kept.
 */
export function classesFromEntryQuarter<T extends { quarter: string | number | null }>(
  classes: T[],
  entryQuarter: string | number | null | undefined
): T[] {
  const from = Number(entryQuarter);
  if (!from || from <= 1) return classes;
  return classes.filter((c) => {
    const q = parseInt(String(c.quarter ?? ''), 10);
    return isNaN(q) || q >= from;
  });
}

/**
 * Every subject (class) of a section, for enrolling a student when admin approves them into it.
 * Classes are linked by sections.id when set, otherwise by the section's name + grade + school year.
 */
export async function findSectionClassIds(
  supabase: Supabase,
  section: { id: string; name: string; grade_level: string; school_year: string },
  entryQuarter: string | number | null | undefined
): Promise<{ classIds: string[] } | { error: string }> {
  const byId = await supabase.from('classes').select('id, quarter').eq('section_id', section.id).eq('is_active', true);
  if (byId.error) return { error: byId.error.message };
  let classes = byId.data ?? [];
  if (classes.length === 0) {
    const byName = await supabase
      .from('classes')
      .select('id, quarter')
      .eq('section', section.name)
      .eq('grade_level', section.grade_level)
      .eq('school_year', section.school_year)
      .eq('is_active', true);
    if (byName.error) return { error: byName.error.message };
    classes = byName.data ?? [];
  }
  return { classIds: classesFromEntryQuarter(classes, entryQuarter).map((c) => c.id) };
}
