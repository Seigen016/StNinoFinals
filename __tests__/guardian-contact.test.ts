import { describe, expect, it } from 'vitest';
import { pickGuardianContact } from '../lib/guardian-contact';

const guardians = [
  { id: 'p1', phone_number: '09170000001', email: 'p1@example.com' },
  { id: 'p2', phone_number: '09170000002', email: 'p2@example.com' },
];

describe('pickGuardianContact', () => {
  it('uses the guardian phone/email saved on the student record first', () => {
    const student = { id: 's', guardian_phone: ' 09179999999 ', guardian_email: 'g@example.com' };
    expect(pickGuardianContact(student, [{ user_id: 'p1' }], guardians)).toEqual({ phone: '09179999999', email: 'g@example.com' });
  });

  it('falls back to the linked guardian accounts, primary first', () => {
    const links = [{ user_id: 'p1', is_primary: false }, { user_id: 'p2', is_primary: true }];
    expect(pickGuardianContact({ id: 's' }, links, guardians)).toEqual({ phone: '09170000002', email: 'p2@example.com' });
  });

  it('skips a linked guardian with no phone', () => {
    const noPhone = [{ id: 'p1', phone_number: '', email: 'p1@example.com' }, guardians[1]];
    const contact = pickGuardianContact({ id: 's' }, [{ user_id: 'p1' }, { user_id: 'p2' }], noPhone);
    expect(contact.phone).toBe('09170000002');
    expect(contact.email).toBe('p1@example.com');
  });

  it('never uses the student’s own phone: nothing linked means nobody to text', () => {
    const student = { id: 's', phone_number: '09175555555' } as any;
    expect(pickGuardianContact(student, [], [])).toEqual({ phone: null, email: null });
  });
});
