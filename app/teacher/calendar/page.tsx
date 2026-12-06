'use client';

import { ScheduleOfClassesCard } from '@/components/schedule/schedule-of-classes';
import { formatTime12 } from '@/lib/rooms';
import { classSchedule, TIMETABLE_DAY_NAMES, toScheduledClass, type ClassSchedule } from '@/lib/timetable';
import { useRefresh } from '@/lib/refresh-context';
import { Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Teacher {
  id: number | string;
  first_name?: string;
  last_name?: string;
}

/** The teacher's weekly "Schedule of Classes" (active subjects), with today's classes on top. */
export default function TeacherCalendar() {
  const router = useRouter();
  const { refreshKey } = useRefresh();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [schedule, setSchedule] = useState<ClassSchedule | null>(null);
  const [error, setError] = useState('');
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem('teacher');
    if (!stored) {
      router.push('/login?role=teacher');
      return;
    }
    try {
      setTeacher(JSON.parse(stored));
    } catch {
      localStorage.removeItem('teacher');
      router.push('/login?role=teacher');
    }
    setToday(['Su', 'M', 'T', 'W', 'Th', 'F', 'Sa'][new Date().getDay()]);
  }, [router]);

  useEffect(() => {
    if (!teacher?.id) return;
    setError('');
    fetch(`/api/teacher/classes?teacherId=${teacher.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) throw new Error(data.error);
        const active = (data.classes ?? []).filter((c: any) => c.is_active !== false);
        setSchedule(classSchedule(active.map(toScheduledClass), 'teacher'));
      })
      .catch(() => setError('We could not load your schedule. Please refresh the page.'));
  }, [teacher, refreshKey]);

  const todays = (schedule?.entries ?? [])
    .filter((e) => e.day === today)
    .sort((a, b) => a.start.localeCompare(b.start));
  const name = [teacher?.first_name, teacher?.last_name].filter(Boolean).join(' ');

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">My Schedule</h2>
        <p className="text-sm text-gray-500 mt-0.5">Your classes for the week.</p>
      </div>

      {schedule && today && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900">
            <Clock className="w-4 h-4 text-red-800" />
            Today{TIMETABLE_DAY_NAMES[today] ? ` (${TIMETABLE_DAY_NAMES[today]})` : ''}:
          </span>
          {todays.length === 0 ? (
            <span className="text-gray-500">No classes</span>
          ) : (
            todays.map((e, i) => (
              <span key={i} className="rounded-md bg-gray-100 px-2 py-0.5 text-gray-700">
                {formatTime12(e.start)}–{formatTime12(e.end)} · <span className="font-medium">{e.lines[0]}</span>
                {e.lines.slice(1).length > 0 && ` · ${e.lines.slice(1).join(' · ')}`}
              </span>
            ))
          )}
        </div>
      )}

      <ScheduleOfClassesCard
        title="Schedule of Classes"
        schedule={schedule}
        error={error}
        emptyText="No scheduled classes yet. Your subjects appear here once the admin sets their schedule."
        pdf={{ fileName: `Schedule_${name.replace(/\s+/g, '_') || 'teacher'}.pdf`, info: [['Teacher', name]] }}
      />
    </div>
  );
}
