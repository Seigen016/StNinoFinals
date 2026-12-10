import { normalizeGender } from '@/lib/gender';
import { NAME_FIELDS, nameCaseFields } from '@/lib/person';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = nameCaseFields(await request.json(), NAME_FIELDS);
    const { teacherId, first_name, last_name, middle_name, suffix, phone_number, address, date_of_birth, gender } = body;

    if (!teacherId) {
      return NextResponse.json({ success: false, error: 'Teacher ID is required' }, { status: 400 });
    }

    // Personal info is required when it is sent (a photo-only update sends none of it)
    const required: [unknown, string][] = [
      [first_name, 'First name'], [last_name, 'Last name'], [phone_number, 'Phone number'],
      [address, 'Address'], [date_of_birth, 'Date of birth'], [gender, 'Gender'],
    ];
    for (const [value, label] of required) {
      if (value !== undefined && !String(value ?? '').trim()) {
        return NextResponse.json({ success: false, error: `${label} is required.` }, { status: 400 });
      }
    }
    if (gender !== undefined && !normalizeGender(gender)) {
      return NextResponse.json({ success: false, error: 'Gender must be Male or Female.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { photo_url } = body;

    const updateData: Record<string, any> = {};

    if (first_name   !== undefined) updateData.first_name    = first_name;
    if (last_name    !== undefined) updateData.last_name     = last_name;
    if (middle_name  !== undefined) updateData.middle_name   = middle_name || null;
    if (suffix       !== undefined) updateData.suffix        = suffix || null;
    if (phone_number !== undefined) updateData.phone_number  = phone_number || null;
    if (address      !== undefined) updateData.address       = address || null;
    if (date_of_birth !== undefined) updateData.date_of_birth = date_of_birth || null;
    if (photo_url    !== undefined) updateData.photo_url     = photo_url || null;
    if (gender       !== undefined) updateData.gender        = normalizeGender(gender);

    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from('users')
      .update(updateData)
      .eq('id', teacherId)
      .eq('role', 'teacher')
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, teacher: data, message: 'Profile updated successfully' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Internal server error' }, { status: 500 });
  }
}
