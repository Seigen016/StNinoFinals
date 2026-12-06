'use client';

import { useMemo } from 'react';
import { DAY_LABELS, formatTime12 } from '@/lib/rooms';

export interface CalendarEntry {
  id: string;
  subject: string;
  code?: string | null;
  room?: string | null;
  teacher?: string | null;
  gradeLevel?: string | null;
  section?: string | null;
  day: string;
  start: string;
  end: string;
}

const DAY_ORDER = ['M', 'T', 'W', 'Th', 'F'];

interface WeeklyScheduleCalendarProps {
  entries: CalendarEntry[];
  onDayClick?: (day: string) => void;
  onEntryClick?: (entry: CalendarEntry) => void;
}

export function WeeklyScheduleCalendar({
  entries,
  onDayClick,
  onEntryClick,
}: WeeklyScheduleCalendarProps) {
  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.day) ?? [];
      list.push(entry);
      map.set(entry.day, list);
    }
    // chronological order inside each day
    for (const list of map.values()) {
      list.sort((a, b) => a.start.localeCompare(b.start));
    }
    return map;
  }, [entries]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {DAY_ORDER.map((day) => {
        const dayEntries = byDay.get(day) ?? [];
        return (
          <div
            key={day}
            className="rounded-xl border border-gray-200 bg-white overflow-hidden flex flex-col"
          >
            <button
              type="button"
              onClick={() => onDayClick?.(day)}
              className="flex items-center justify-between gap-2 px-3 py-2 bg-gray-50 border-b border-gray-100 text-left hover:bg-gray-100 active:scale-[0.99] transition-[background-color,transform] duration-150 ease-out"
            >
              <span className="text-sm font-semibold text-gray-700">{DAY_LABELS[day]}</span>
              <span className="text-[11px] font-medium text-gray-400">
                {dayEntries.length > 0 ? `${dayEntries.length} class${dayEntries.length > 1 ? 'es' : ''}` : 'Free'}
              </span>
            </button>

            <div className="p-2 space-y-2 flex-1 min-h-[120px]">
              {dayEntries.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-gray-300 py-6">
                  No classes
                </div>
              ) : (
                dayEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onEntryClick?.(entry)}
                    className="w-full text-left rounded-lg border-l-4 border-primary bg-primary/5 hover:bg-primary/10 px-2.5 py-2 transition-[background-color] duration-150 ease-out"
                  >
                    <div className="text-[11px] font-medium text-primary">
                      {formatTime12(entry.start)} – {formatTime12(entry.end)}
                    </div>
                    <div className="text-sm font-semibold text-gray-800 truncate" title={entry.subject}>
                      {entry.subject}
                    </div>
                    {(entry.room || entry.teacher) && (
                      <div className="text-[11px] text-gray-500 truncate">
                        {[entry.room, entry.teacher].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}