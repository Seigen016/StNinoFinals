import { findGuardianContact } from '@/lib/guardian-contact';
import { EmailService } from '@/lib/services/email-service';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { TextBeeService } from '@/services/textbee';
import { formatDateTime } from '@/lib/format-date';
import { NextRequest, NextResponse } from 'next/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/admin/test-attendance-notify
 *
 * Either a manual test (body: { email?, phone?, studentName?, gradeLevel?, section?, scanType? })
 * or a real student (body: { studentId, scanType?, send? }), where studentId is the student's
 * account id or LRN. With a student, the guardian is found exactly the way an RFID scan finds
 * them (findGuardianContact) and the message uses the student's real name/grade/section, but no
 * attendance is recorded. A student test only previews who would be notified unless send: true
 * (TextBee allows few SMS per day, so a stray call must not use one).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { studentId } = body;
    const send = body.send === true;
    const type: 'timein' | 'timeout' = body.scanType === 'timeout' ? 'timeout' : 'timein';

    let email: string | null = body.email || null;
    let phone: string | null = body.phone || null;
    let name = body.studentName || 'Test Student';
    let grade = body.gradeLevel || 'Grade 7';
    let sec = body.section || 'Section A';

    if (studentId) {
      const supabase = getSupabaseAdmin();
      const key = String(studentId).trim();
      const { data: student, error } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'student')
        .eq(UUID.test(key) ? 'id' : 'student_number', key)
        .maybeSingle();
      if (error || !student) {
        return NextResponse.json({ success: false, error: `No student found with id or LRN "${key}".` }, { status: 404 });
      }
      const guardian = await findGuardianContact(supabase, student);
      phone = guardian.phone;
      email = guardian.email;
      name = `${student.first_name ?? ''} ${student.last_name ?? ''}`.trim() || 'Student';
      grade = student.grade_level || 'N/A';
      sec = student.section || 'N/A';

      if (!phone && !email) {
        return NextResponse.json(
          {
            success: false,
            error: `${name} has no guardian phone or email: none on the student record and no linked guardian account with one. Add it in Admin › Students, or link a guardian.`,
          },
          { status: 422 }
        );
      }
      if (!send) {
        return NextResponse.json({
          success: true,
          dryRun: true,
          note: 'Preview only, nothing sent. Add "send": true to send 1 SMS (and 1 email) to this guardian.',
          student: { name, gradeLevel: grade, section: sec },
          wouldNotify: { phone, email },
        });
      }
    } else if (!email && !phone) {
      return NextResponse.json(
        { success: false, error: 'Provide a studentId (account id or LRN), or at least an email or phone number' },
        { status: 400 }
      );
    }

    const scanTime = formatDateTime(new Date());
    const results: { email?: string; sms?: string } = {};

    if (email) {
      try {
        await EmailService.sendAttendanceNotification({
          parentEmail: email,
          studentName: name,
          gradeLevel: grade,
          section: sec,
          scanType: type,
          scanTime,
        });
        results.email = `sent to ${email}`;
      } catch (err: any) {
        results.email = `failed: ${err?.message || 'Unknown error'}`;
      }
    }

    if (phone) {
      try {
        const scanTypeText = type === 'timein' ? 'timed in' : 'timed out';
        const message = `Dear parent, ${name} (${grade} - ${sec}) ${scanTypeText} at ${scanTime}. — Sto Niño Portal`;
        // TextBeeService turns 09XXXXXXXXX into +639XXXXXXXXX
        const messageId = await TextBeeService.sendSms(String(phone).trim(), message);
        results.sms = `sent to ${phone} (ID: ${messageId})`;
      } catch (err: any) {
        results.sms = `failed: ${err?.response?.data?.message || err?.message || 'Unknown error'}`;
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Test notification sent',
      results,
      details: { studentName: name, gradeLevel: grade, section: sec, scanType: type, scanTime },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
