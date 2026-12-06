'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { normalizeGender } from '@/lib/gender';

/** Male / Female picker for user forms; empty shows the placeholder (gender is required on save). */
export function GenderSelect({ value, onChange }: { value: string | null | undefined; onChange: (gender: string) => void }) {
  return (
    <Select value={normalizeGender(value) ?? ''} onValueChange={onChange}>
      <SelectTrigger aria-label="Gender">
        <SelectValue placeholder="Select gender" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="Male">Male</SelectItem>
        <SelectItem value="Female">Female</SelectItem>
      </SelectContent>
    </Select>
  );
}
