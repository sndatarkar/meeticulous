import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { getMyKyc } from '../../services/api';
import { Banner } from './DashboardKycBanner';

const NEEDS = { pan: 'your PAN (KYC)', gstin: 'your GSTIN' };

/**
 * SellerKycNotice — shown in a product / course / membership-tier editor when the
 * item is paid and the host can't sell yet. Checkout refuses paid goods until the
 * host has an approved KYC with a PAN, plus a GSTIN if GST-registered (founder
 * 2026-12-11); GET /kyc/me `selling.missing` says which is missing.
 *
 * Props: paid — the item has a price above 0.
 */
export default function SellerKycNotice({ paid }) {
  const [missing, setMissing] = useState(null);
  useEffect(() => {
    if (!paid || missing) return undefined;
    let live = true;
    Promise.resolve().then(() => getMyKyc())
      .then(({ data }) => { if (live) setMissing(data?.selling?.missing || []); })
      .catch(() => {}); // best-effort: the checkout gate is server-side
    return () => { live = false; };
  }, [paid, missing]);

  if (!paid || !missing?.length) return null;
  const needs = missing.map((m) => NEEDS[m] || m).join(' and ');
  return (
    <Banner
      tone={{ label: 'Finish KYC' }}
      Icon={ShieldCheck}
      title={`Buyers can't pay for this until you add ${needs}`}
      body="Paid products, courses and memberships need a verified PAN, and a GSTIN if you're GST-registered."
    />
  );
}
