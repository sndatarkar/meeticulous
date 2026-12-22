import { describe, it, expect } from 'vitest';
import firstName from '../firstName';
import { TESTIMONIALS } from '../../data/testimonials';

describe('firstName', () => {
  it.each([
    ['Ar. Pranav Kadoo', 'Pranav'],
    ['Dr. Yukta Bawankar', 'Yukta'],
    ['Dr Yukta Bawankar', 'Yukta'],
    ['Dr.Yukta Bawankar', 'Yukta'],
    ['Prof. Dr. Meera Iyer', 'Meera'],
    ['mr. arjun rao', 'arjun'],
    ['CA Rohan Shah', 'Rohan'],
    ['Adv. Neha Joshi', 'Neha'],
    ['Vishal Chaware', 'Vishal'],
    ['  Mukesh  ', 'Mukesh'],
  ])('%s -> %s', (full, first) => expect(firstName(full)).toBe(first));

  it('keeps real names that only look like a title', () => {
    expect(firstName('Sri Lakshmi')).toBe('Sri');
    expect(firstName('Drishti Rao')).toBe('Drishti');
    expect(firstName('Ca Nguyen')).toBe('Ca');
    expect(firstName('Arjun Ravikumar')).toBe('Arjun');
  });

  it('falls back to the whole name when only a title is left, and to the fallback when empty', () => {
    expect(firstName('Dr.')).toBe('Dr.');
    expect(firstName('', 'there')).toBe('there');
    expect(firstName(null, 'there')).toBe('there');
    expect(firstName(undefined)).toBe('');
  });

  it('never labels a testimonial with a bare title', () => {
    TESTIMONIALS.forEach((t) => expect(firstName(t.name)).not.toMatch(/\.$/));
  });
});
