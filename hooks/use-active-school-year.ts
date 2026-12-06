'use client';

import { getActiveSchoolYear } from '@/lib/school-year';
import { useEffect, useState } from 'react';

/** The school year that is open right now (falls back to the calendar guess if the call fails). */
export function useActiveSchoolYear() {
  const [year, setYear] = useState(getActiveSchoolYear());
  useEffect(() => {
    fetch('/api/active-period')
      .then((r) => r.json())
      .then((d) => d?.success && d.schoolYear && setYear(d.schoolYear))
      .catch(() => {});
  }, []);
  return year;
}
