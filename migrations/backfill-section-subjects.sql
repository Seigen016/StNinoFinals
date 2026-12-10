-- Repair: students approved into a section before 2026-12-03 were put in NONE of the
-- section's subjects (the approval looked up a 'semester' column that no longer exists,
-- so the lookup failed silently). This enrolls them now, the same way approval does:
--   * only each student's latest approved request per school year
--   * only if the student is STILL in that section (students who moved are left alone)
--   * only active subjects of that section; a mid-year transferee from their entry quarter on
-- Safe to re-run: rows that already exist are skipped.

-- 1. PREVIEW: who gets which subject (run this first; nothing is changed)
WITH latest AS (
  SELECT DISTINCT ON (er.student_id, er.school_year)
         er.student_id, er.assigned_section_id, er.entry_quarter
  FROM enrollment_requests er
  WHERE er.status = 'approved' AND er.assigned_section_id IS NOT NULL
  ORDER BY er.student_id, er.school_year, er.updated_at DESC
), targets AS (
  SELECT l.student_id, c.id AS class_id, u.first_name, u.last_name, s.grade_level, s.name AS section, c.class_name
  FROM latest l
  JOIN sections s ON s.id = l.assigned_section_id
  JOIN users u    ON u.id = l.student_id AND u.section = s.name AND u.grade_level = s.grade_level
  JOIN classes c  ON c.is_active
                 AND (c.section_id = s.id
                      OR (c.section_id IS NULL AND c.section = s.name AND c.grade_level = s.grade_level AND c.school_year = s.school_year))
  WHERE COALESCE(l.entry_quarter, 1) <= 1
     OR c.quarter IS NULL
     OR c.quarter::text !~ '^\d+$'
     OR c.quarter::text::int >= l.entry_quarter
)
SELECT t.first_name, t.last_name, t.grade_level, t.section, t.class_name
FROM targets t
WHERE NOT EXISTS (SELECT 1 FROM user_classes uc WHERE uc.user_id = t.student_id AND uc.class_id = t.class_id)
ORDER BY t.last_name, t.class_name;

-- 2. APPLY: run this after the preview looks right
WITH latest AS (
  SELECT DISTINCT ON (er.student_id, er.school_year)
         er.student_id, er.assigned_section_id, er.entry_quarter
  FROM enrollment_requests er
  WHERE er.status = 'approved' AND er.assigned_section_id IS NOT NULL
  ORDER BY er.student_id, er.school_year, er.updated_at DESC
), targets AS (
  SELECT l.student_id, c.id AS class_id
  FROM latest l
  JOIN sections s ON s.id = l.assigned_section_id
  JOIN users u    ON u.id = l.student_id AND u.section = s.name AND u.grade_level = s.grade_level
  JOIN classes c  ON c.is_active
                 AND (c.section_id = s.id
                      OR (c.section_id IS NULL AND c.section = s.name AND c.grade_level = s.grade_level AND c.school_year = s.school_year))
  WHERE COALESCE(l.entry_quarter, 1) <= 1
     OR c.quarter IS NULL
     OR c.quarter::text !~ '^\d+$'
     OR c.quarter::text::int >= l.entry_quarter
)
INSERT INTO user_classes (user_id, class_id, membership_type)
SELECT student_id, class_id, 'student' FROM targets
ON CONFLICT (user_id, class_id) DO NOTHING;
