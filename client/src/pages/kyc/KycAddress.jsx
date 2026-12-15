import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useKyc } from '../../context/KycContext';
import { FormField, Input, Button } from '../../components/dashboard/ui';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { INDIAN_STATES } from '../../lib/indianStates';
import { addressErrors } from './kycRules';

export default function KycAddress() {
  const { address, setAddress, submit } = useKyc();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const setAddr = (k) => (e) => {
    setAddress((a) => ({ ...a, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  // Address is the final input step — submit the whole KYC here.
  const onSubmit = async (e) => {
    e.preventDefault();
    const found = addressErrors(address);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    try {
      await submit();
      navigate('/dashboard/kyc/flow/submitted');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not submit. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-[24px] bg-white p-5 sm:p-6">
      <h2 className="mb-0 font-display text-[18px] font-bold tracking-[-0.02em] text-ink sm:text-[20px]">Registered address</h2>
      <p className="mb-5 mt-1 text-[14px] text-muted">Required to set up your payout account.</p>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormField label="Address line 1" htmlFor="a-street1" error={errors.addr_street1} required className="mb-0">
          <Input id="a-street1" invalid={!!errors.addr_street1} aria-invalid={!!errors.addr_street1} value={address.addr_street1} onChange={setAddr('addr_street1')} placeholder="House / street" />
        </FormField>
        <FormField label="Address line 2" htmlFor="a-street2" error={errors.addr_street2} required className="mb-0">
          <Input id="a-street2" invalid={!!errors.addr_street2} aria-invalid={!!errors.addr_street2} value={address.addr_street2} onChange={setAddr('addr_street2')} placeholder="Area / landmark" />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="City" htmlFor="a-city" error={errors.addr_city} required className="mb-0">
            <Input id="a-city" invalid={!!errors.addr_city} aria-invalid={!!errors.addr_city} value={address.addr_city} onChange={setAddr('addr_city')} placeholder="City" />
          </FormField>
          <FormField label="State" htmlFor="a-state" error={errors.addr_state} required className="mb-0">
            <MeetDropdown id="a-state" searchable placeholder="Choose a state" className={errors.addr_state ? 'mt-dd--invalid' : ''}
              value={address.addr_state} onChange={(v) => setAddr('addr_state')({ target: { value: v } })}
              options={INDIAN_STATES.map((s) => s.name)} />
          </FormField>
        </div>
        <FormField label="PIN code" htmlFor="a-pin" error={errors.addr_postal_code} required hint="6 digits" className="mb-0">
          <Input id="a-pin" invalid={!!errors.addr_postal_code} aria-invalid={!!errors.addr_postal_code} inputMode="numeric" maxLength={6} value={address.addr_postal_code} onChange={setAddr('addr_postal_code')} placeholder="560001" />
        </FormField>

        <div className="flex gap-3 pt-2">
          <Button type="button" size="lg" variant="outline" full onClick={() => navigate('/dashboard/kyc/flow/bank')}>Back</Button>
          <Button type="submit" size="lg" full disabled={submitting}>{submitting ? 'Submitting…' : 'Submit for verification'}</Button>
        </div>
      </form>
    </section>
  );
}
