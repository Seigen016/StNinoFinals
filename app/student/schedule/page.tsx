'use client';

import { ScheduleOfClassesCard } from '@/components/schedule/schedule-of-classes';
import { classSchedule, toScheduledClass, type ClassSchedule } from '@/lib/timetable';
import { useEffect, useState } from 'react';
import { useStudentAuth } from '../hooks/useStudentAuth';

/** The student's "Schedule of Classes" (active subjects), in the school's printed grid format. */
function ClassScheduleCard({ student }: { student: { id: string | number; first_name?: string; last_name?: string; grade_level?: string | null; section?: string | null } }) {
  const [schedule, setSchedule] = useState<ClassSchedule | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/student/dashboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: student.id }),
    })
      .then((res) => res.json())
      .then((payload) => {
        if (!payload?.success) throw new Error(payload?.error);
        const classes: any[] = (payload.data?.classes ?? []).filter((c: any) => c.is_active !== false);
        setSchedule(classSchedule(classes.map(toScheduledClass), 'student'));
      })
      .catch(() => setError('We could not load your class schedule. Please refresh the page.'));
  }, [student.id]);

  const name = [student.first_name, student.last_name].filter(Boolean).join(' ');
  return (
    <ScheduleOfClassesCard
      title="Schedule of Classes"
      description="Your subjects for the week"
      schedule={schedule}
      error={error}
      emptyText="No class schedule yet. It appears here once you are enrolled in a section's subjects."
      pdf={{
        fileName: `Schedule_${name.replace(/\s+/g, '_') || 'student'}.pdf`,
        info: [['Student', name], ['Grade', student.grade_level || ''], ['Section', student.section || '']],
      }}
    />
  );
}

export default function SchedulePage() {
  const { student, isLoading } = useStudentAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-red-800 border-t-transparent" />
      </div>
    );
  }
  if (!student) return null;

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-2xl font-bold text-gray-900">Schedule</h2>
      <ClassScheduleCard student={student as any} />
    </div>
  );
}
