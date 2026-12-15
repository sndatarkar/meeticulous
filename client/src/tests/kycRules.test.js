import { describe, it, expect } from 'vitest';
import { normalizeMobile, personalErrors, bankErrors, addressErrors } from '../pages/kyc/kycRules';

const person = { full_name: 'Asha Rao', email: 'asha@gmail.com', phone: '9876543210', pan_number: 'abcpe1234f' };
const bank = { holder_name: 'Asha', bank_name: 'HDFC', account_number: '1234 5678 9012', ifsc: 'hdfc0001234' };
const address = { addr_street1: '1 MG Road', addr_street2: 'Indiranagar', addr_city: 'Bengaluru', addr_state: 'Karnataka', addr_postal_code: '560001' };

describe('kycRules', () => {
  it('accepts valid steps', () => {
    expect(personalErrors(person)).toEqual({});
    expect(bankErrors(bank, '123456789012')).toEqual({});
    expect(addressErrors(address)).toEqual({});
  });
  it.each([['+91 98765 43210', '9876543210'], ['09876543210', '9876543210'], ['9187654321', '9187654321']])('normalizes %s', (a, b) => {
    expect(normalizeMobile(a)).toBe(b);
  });
  it.each(['762067764754648', '1234567890', '98765'])('rejects phone %s', (phone) => {
    expect(personalErrors({ ...person, phone })).toHaveProperty('phone');
  });
  it.each(['hingeshruti1@gmail.comcnsns', 'a@gmail.con', 'nope'])('rejects email %s', (email) => {
    expect(personalErrors({ ...person, email })).toHaveProperty('email');
  });
  it('rejects a PAN whose holder-type letter does not exist', () => {
    expect(personalErrors({ ...person, pan_number: 'ABCDE1234F' })).toHaveProperty('pan_number');
  });
  it('rejects account numbers that do not match', () => {
    expect(bankErrors(bank, '123456789013')).toEqual({ confirm_account: "The account numbers don't match" });
  });
  it('needs a state and a real PIN', () => {
    expect(Object.keys(addressErrors({ ...address, addr_state: '', addr_postal_code: '012345' }))).toEqual(['addr_state', 'addr_postal_code']);
  });
});
