import { useState } from 'react';
import { readFileSync } from 'fs';
import path from 'path';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock('../services/api', async (orig) => Object.fromEntries(Object.keys(await orig()).map((k) => [k, vi.fn(() => Promise.resolve({ data: {} }))])));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u', name: '', email: 'a@b.c' }, updateUser: vi.fn() }) }));

import toast from 'react-hot-toast';
import * as api from '../services/api';
import { FieldError, FieldErrors, FormField, Input, useFieldErrors } from '../components/dashboard/ui';
import ReviewModal from '../components/booking/ReviewModal';
import Feedback from '../pages/Feedback';

const describedBy = (el) => document.getElementById(el.getAttribute('aria-describedby'))?.textContent;
beforeEach(() => vi.clearAllMocks());

describe('useFieldErrors', () => {
  const saved = vi.fn();
  const scrolled = vi.fn();
  function Demo() {
    const [form, setForm] = useState({ name: '', price: '', tags: [] });
    const fields = useFieldErrors(() => ({
      tags: !form.tags.length && 'Add a tag.', // listed first, but lower on the page
      name: !form.name.trim() && 'Enter a name.',
      gone: form.name === 'hidden' && 'This field is switched off.',
    }));
    const save = (e) => { e.preventDefault(); if (!fields.stop(e.currentTarget)) saved(); };
    const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
    return (
      <FieldErrors value={fields}>
        <form data-testid="form" onSubmit={save} noValidate onInput={fields.onInput}>
          <FormField label="Name" htmlFor="name" hint="As on your card"><Input id="name" value={form.name} onChange={set('name')} /></FormField>
          <FormField label="Price" htmlFor="price"><Input id="price" type="number" min={0} value={form.price} onChange={set('price')} /></FormField>
          <div id="tags"><button type="button" onClick={() => setForm((f) => ({ ...f, tags: ['a'] }))}>Add tag</button><FieldError id="tags" /></div>
          <button type="button" onClick={() => fields.server({ response: { data: { errors: [{ field: 'price_inr', message: 'Too high' }] } } }, { price_inr: 'price' })}>server says no</button>
        </form>
      </FieldErrors>
    );
  }
  const submit = () => fireEvent.submit(screen.getByTestId('form'));
  beforeEach(() => { Element.prototype.scrollIntoView = scrolled; });

  it('says nothing until they try to save, then marks every field and goes to the first on the page', () => {
    render(<Demo />);
    const name = screen.getByLabelText('Name');
    expect(name.getAttribute('aria-invalid')).toBeNull();
    submit();
    expect(saved).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(describedBy(name)).toBe('Enter a name.');
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(screen.queryByText('As on your card')).toBeNull(); // the error takes the hint's place
    expect(screen.getByText('Add a tag.')).toBeTruthy();
    expect(document.activeElement).toBe(name);
    expect(scrolled).toHaveBeenCalledWith({ block: 'center' });
  });

  it('an error goes as soon as its field is right; the others stay', () => {
    render(<Demo />);
    submit();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Asha' } });
    expect(screen.queryByText('Enter a name.')).toBeNull();
    expect(screen.getByText('Add a tag.')).toBeTruthy();
    submit();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add tag' })); // no input to focus: its button
    fireEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    submit();
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it('still stops what the browser would have stopped, under the field', () => {
    render(<Demo />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Asha' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    const price = screen.getByLabelText('Price');
    fireEvent.change(price, { target: { value: '-5' } });
    submit();
    expect(saved).not.toHaveBeenCalled();
    expect(price.getAttribute('aria-invalid')).toBe('true');
    expect(describedBy(price)).toBeTruthy();
    fireEvent.input(price, { target: { value: '5' } });
    expect(price.getAttribute('aria-invalid')).toBeNull();
  });

  it('a problem with no field on the page is still said, as a message', () => {
    render(<Demo />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'hidden' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    submit();
    expect(saved).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('This field is switched off.');
  });

  it("puts the server's field error under its field", () => {
    render(<Demo />);
    fireEvent.click(screen.getByRole('button', { name: 'server says no' }));
    expect(describedBy(screen.getByLabelText('Price'))).toBe('Too high');
  });
});

describe('small forms', () => {
  it('a review without a rating says so under the stars', () => {
    render(<ReviewModal open onClose={() => {}} booking={{ id: 'b1' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
    expect(screen.getByText('Pick a rating')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'rate 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'rate 4' }));
    expect(screen.queryByText('Pick a rating')).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
    expect(api.createReview).not.toHaveBeenCalled();
  });

  it('empty feedback says so under the box', () => {
    render(<MemoryRouter><Feedback /></MemoryRouter>);
    const box = document.getElementById('fb-body');
    fireEvent.submit(box.closest('form'));
    expect(describedBy(box)).toBe('Please write your feedback');
    expect(toast.error).not.toHaveBeenCalled();
    expect(api.submitFeedback).not.toHaveBeenCalled();
  });
});

// Founder, 2026-12-25: an error about one field sits right under it, never in a pop-up.
describe('no form goes back to pop-ups', () => {
  it.each([
    'pages/services/ServiceForm', 'pages/catalog/CourseEditor', 'pages/catalog/ProductEditor', 'pages/catalog/TierEditor',
    'pages/grow/YourPage', 'pages/grow/GrowReviews', 'pages/settings/AccountPane', 'pages/ProfileSetup', 'pages/onboarding/ServiceStep',
    'pages/CustomerProfile', 'pages/Feedback', 'pages/help/FeedbackSheet', 'pages/HostCoupons', 'pages/ReviewPage', 'pages/SubmitReview',
    'components/booking/ReviewModal',
  ])('%s', (file) => {
    const src = readFileSync(path.resolve(__dirname, `../${file}.jsx`), 'utf8');
    expect(src).toMatch(/useFieldErrors/);
    // a check on the form's own values that ends in a pop-up, on the same line or the next
    const checks = src.match(/if \((?=[^\n]*(?:form\.|payload\.|title|category|rating|body|v\.length))[^\n]*\)\s*(?:\{\s*)?(?:return )?toast\.error\([^\n]*/g) || [];
    expect(checks.filter((c) => !/upgrade|file\.|rules\.max|status ===/.test(c))).toEqual([]);
  });
});
