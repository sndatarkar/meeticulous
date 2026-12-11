import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SellerKycNotice from './SellerKycNotice';
import { getMyKyc } from '../../services/api';

vi.mock('../../services/api', () => ({ getMyKyc: vi.fn() }));

const setup = (paid) => render(<MemoryRouter><SellerKycNotice paid={paid} /></MemoryRouter>);
const kyc = (missing) => getMyKyc.mockResolvedValue({ data: { selling: { ready: !missing.length, missing } } });

describe('SellerKycNotice', () => {
  beforeEach(() => getMyKyc.mockReset());

  it('paid item, no KYC → says PAN is needed and links to KYC', async () => {
    kyc(['pan']);
    setup(true);
    expect(await screen.findByText(/until you add your PAN \(KYC\)/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Finish KYC/i })).toHaveAttribute('href', '/dashboard/kyc');
  });

  it('names the GSTIN when that is what is missing', async () => {
    kyc(['pan', 'gstin']);
    setup(true);
    expect(await screen.findByText(/your PAN \(KYC\) and your GSTIN/i)).toBeInTheDocument();
  });

  it('ready host → nothing shown', async () => {
    kyc([]);
    setup(true);
    await waitFor(() => expect(getMyKyc).toHaveBeenCalled());
    expect(screen.queryByText(/Buyers can't pay/i)).toBeNull();
  });

  it('free item → no fetch, nothing shown', () => {
    setup(false);
    expect(getMyKyc).not.toHaveBeenCalled();
    expect(screen.queryByText(/Buyers can't pay/i)).toBeNull();
  });
});
