-- Repair: students approved from an admission before approval started copying the guardian's
-- contact onto the student account have no guardian phone, so attendance SMS has no one to text.
-- This copies it from their latest approved admission (matched by the student's email), the
-- same way approval does now:
--   guardian_phone = the admission's guardian phone (else its contact phone)
--   guardian_name / guardian_email = the admission's parent name / parent email
-- Only fills empty fields: anything already on the student account is kept.
-- Safe to re-run.

-- 1. PREVIEW: who gets what (run this first; nothing is changed)
WITH latest AS (
  SELECT DISTINCT ON (LOWER(TRIM(email_address)))
         LOWER(TRIM(email_address)) AS email_key,
         COALESCE(NULLIF(TRIM(guardian_phone), ''), NULLIF(TRIM(phone_number), '')) AS phone,
         parent_name, parent_email
  FROM admissions
  WHERE status = 'approved'
  ORDER BY LOWER(TRIM(email_address)), updated_at DESC NULLS LAST
)
SELECT u.first_name, u.last_name, u.grade_level, u.section, a.phone AS new_guardian_phone, a.parent_name AS new_guardian_name
FROM users u
JOIN latest a ON a.email_key = LOWER(TRIM(u.email))
WHERE u.role = 'student'
  AND COALESCE(TRIM(u.guardian_phone), '') = ''
  AND a.phone IS NOT NULL
ORDER BY u.last_name, u.first_name;

-- 2. APPLY: run this after the preview looks right
WITH latest AS (
  SELECT DISTINCT ON (LOWER(TRIM(email_address)))
         LOWER(TRIM(email_address)) AS email_key,
         COALESCE(NULLIF(TRIM(guardian_phone), ''), NULLIF(TRIM(phone_number), '')) AS phone,
         parent_name, parent_email
  FROM admissions
  WHERE status = 'approved'
  ORDER BY LOWER(TRIM(email_address)), updated_at DESC NULLS LAST
)
UPDATE users u
SET guardian_phone = a.phone,
    guardian_name  = COALESCE(NULLIF(TRIM(u.guardian_name), ''), a.parent_name),
    guardian_email = COALESCE(NULLIF(TRIM(u.guardian_email), ''), a.parent_email)
FROM latest a
WHERE a.email_key = LOWER(TRIM(u.email))
  AND u.role = 'student'
  AND COALESCE(TRIM(u.guardian_phone), '') = ''
  AND a.phone IS NOT NULL;
