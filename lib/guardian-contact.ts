import type { Database } from '@/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface GuardianContact {
  phone: string | null;
  email: string | null;
}

interface StudentContactFields {
  id: string;
  guardian_phone?: string | null;
  guardian_email?: string | null;
}
interface GuardianLink {
  user_id: string;
  is_primary?: boolean | null;
}
interface GuardianAccount {
  id: string;
  phone_number?: string | null;
  email?: string | null;
}

const clean = (v: string | null | undefined) => (v ?? '').trim() || null;

/**
 * Who gets the attendance SMS/email for a student: the guardian phone/email saved on the
 * student's record (from admission) first, then their linked guardian accounts (primary first).
 * Never the student's own phone: that used to be the fallback, so texts went to the child.
 */
export function pickGuardianContact(
  student: StudentContactFields,
  links: GuardianLink[],
  guardians: GuardianAccount[]
): GuardianContact {
  const ordered = [...links]
    .sort((a, b) => Number(!!b.is_primary) - Number(!!a.is_primary))
    .map((link) => guardians.find((g) => g.id === link.user_id))
    .filter((g): g is GuardianAccount => !!g);
  return {
    phone: clean(student.guardian_phone) ?? ordered.map((g) => clean(g.phone_number)).find(Boolean) ?? null,
    email: clean(student.guardian_email) ?? ordered.map((g) => clean(g.email)).find(Boolean) ?? null,
  };
}

/** Looks up the student's linked guardian accounts and picks the contact (see pickGuardianContact). */
export async function findGuardianContact(
  supabase: SupabaseClient<Database>,
  student: StudentContactFields
): Promise<GuardianContact> {
  const { data: links, error: linkError } = await supabase
    .from('user_relationships')
    .select('user_id, is_primary')
    .eq('related_user_id', student.id);
  if (linkError) console.error('Guardian lookup failed (relationships):', linkError.message);

  const ids = (links ?? []).map((l) => l.user_id);
  let guardians: GuardianAccount[] = [];
  if (ids.length > 0) {
    const { data, error } = await supabase.from('users').select('id, phone_number, email').eq('role', 'parent').in('id', ids);
    if (error) console.error('Guardian lookup failed (accounts):', error.message);
    guardians = data ?? [];
  }
  return pickGuardianContact(student, links ?? [], guardians);
}
