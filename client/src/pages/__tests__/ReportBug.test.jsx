import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/api', () => ({ sendBugReport: vi.fn() }));
vi.mock('../../components/common/Seo', () => ({ default: () => null }));
import { sendBugReport } from '../../services/api';
import ReportBug from '../ReportBug';

const renderAt = (url = '/report-a-bug') =>
  render(<MemoryRouter initialEntries={[url]}><ReportBug /></MemoryRouter>);
beforeEach(() => vi.clearAllMocks());

describe('ReportBug', () => {
  it('prefills the page from ?from= and submits FormData with the screenshot', async () => {
    sendBugReport.mockResolvedValue({ data: {} });
    renderAt('/report-a-bug?from=https%3A%2F%2Fmeeticulous.com%2Fcreators');
    expect(screen.getByLabelText(/which page/i).value).toBe('https://meeticulous.com/creators');

    fireEvent.change(screen.getByLabelText(/what happened/i), { target: { value: 'Page is blank' } });
    const png = new File(['x'], 'shot.png', { type: 'image/png' });
    fireEvent.change(document.getElementById('bug-shot'), { target: { files: [png] } });
    expect(screen.getByText('shot.png')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /send report/i }));
    await waitFor(() => expect(screen.getByText('Report sent')).toBeTruthy());
    const fd = sendBugReport.mock.calls[0][0];
    expect(fd.get('description')).toBe('Page is blank');
    expect(fd.get('page_url')).toBe('https://meeticulous.com/creators');
    expect(fd.get('screenshot').name).toBe('shot.png');
  });

  it('refuses a non-image or oversized screenshot before upload', () => {
    renderAt();
    const input = document.getElementById('bug-shot');
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
    expect(screen.getByRole('alert').textContent).toMatch(/PNG, JPG/);
    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [big] } });
    expect(screen.getByRole('alert').textContent).toMatch(/2 MB/);
  });

  it('shows the server message when sending fails', async () => {
    sendBugReport.mockRejectedValue({ response: { data: { message: 'Too many signups. Please try again later.' } } });
    renderAt();
    fireEvent.change(screen.getByLabelText(/what happened/i), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /send report/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Too many/));
  });
});
