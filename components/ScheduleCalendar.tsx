"use client"

import { cn } from "@/lib/utils"
import { useState, useMemo } from "react"

interface ScheduleSlot {
  day: string
  start: string
  end: string
}

interface ScheduleCalendarProps {
  schedule: ScheduleSlot[]
  className?: string
  onDayClick?: (day: string) => void
}

const DAY_LABELS: Record<string, string> = {
  M: "Monday",
  T: "Tuesday",
  W: "Wednesday",
  Th: "Thursday",
  F: "Friday",
}

const DAY_ORDER = ["M", "T", "W", "Th", "F"]

export function ScheduleCalendar({
  schedule,
  className,
  onDayClick,
}: ScheduleCalendarProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null)

  const daysWithSchedule = useMemo(() => {
    const map = new Map<string, { start: string; end: string }[]>()
    for (const slot of schedule) {
      const existing = map.get(slot.day) || []
      existing.push({ start: slot.start, end: slot.end })
      map.set(slot.day, existing)
    }
    return map
  }, [schedule])

  const handleDaySelect = (day: string) => {
    setHoveredDay(day)
    onDayClick?.(day)
  }

  return (
    <div className={className} role="region" aria-label="Schedule calendar">
      <div className="flex flex-col gap-3">
        {/* Day headers */}
        <div className="flex gap-2">
          {DAY_ORDER.map((day) => (
            <div
              key={day}
              className={cn(
                "flex-1 min-w-[1.6rem] rounded-t-lg cursor-pointer",
                hoveredDay === day
                  ? "bg-blue-100 text-blue-800 font-medium"
                  : "text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              )}
              onClick={() => handleDaySelect(day)}
              tabIndex={0}
              role="button"
              aria-label={DAY_LABELS[day]}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  handleDaySelect(day)
                }
              }}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Schedule slots for each day */}
        <div className="grid grid-cols-5 gap-2">
          {DAY_ORDER.map((day) => {
            const slots = daysWithSchedule.get(day) || []
            const isHovered = hoveredDay === day

            return (
              <div
                key={day}
                className={cn(
                  "rounded-b-lg border",
                  isHovered ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white",
                  "group cursor-pointer"
                )}
                onMouseEnter={() => setHoveredDay(day)}
                onMouseLeave={() => setHoveredDay(null)}
                onClick={() => onDayClick?.(day)}
              >
                {/* Day label */}
                <div className="px-2 py-1 text-xs text-gray-500 font-medium">
                  {DAY_LABELS[day]}
                </div>

                {/* Schedule times */}
                <div className="p-2 space-y-1 min-h-[80px]">
                  {slots.length === 0 && (
                    <div className="text-center text-xs text-gray-300">
                      —
                    </div>
                  )}
                  {slots.map((slot, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "bg-primary/20 text-primary border border-primary/20 rounded px-2 py-1 text-xs",
                        isHovered ? "hover:bg-primary/30" : ""
                      )}
                    >
                      {slot.start} - {slot.end}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}