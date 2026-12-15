import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useKyc } from '../../context/KycContext';
import { useAuth } from '../../context/AuthContext';
import { FormField, Input, Button } from '../../components/dashboard/ui';
import { normalizeMobile, personalErrors } from './kycRules';

export default function KycStart() {
  const { personal, setPersonal } = useKyc();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});

  // Prefill from the logged-in host once, without clobbering edits.
  useEffect(() => {
    setPersonal((p) => ({
      ...p,
      full_name: p.full_name || user?.name || user?.full_name || '',
      email: p.email || user?.email || '',
      phone: p.phone || (user?.phone ? normalizeMobile(user.phone) : ''),
    }));
  }, [user, setPersonal]);

  const set = (k) => (e) => {
    setPersonal((p) => ({ ...p, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const next = (e) => {
    e.preventDefault();
    const found = personalErrors(personal);
    setErrors(found);
    if (Object.keys(found).length) return;
    setPersonal((p) => ({ ...p, email: p.email.trim(), phone: normalizeMobile(p.phone), pan_number: p.pan_number.trim().toUpperCase() }));
    navigate('/dashboard/kyc/flow/bank');
  };

  return (
    <section className="rounded-[24px] bg-white p-5 sm:p-6">
      <h2 className="mb-0 font-display text-[18px] font-bold tracking-[-0.02em] text-ink sm:text-[20px]">Personal details</h2>
      <p className="mb-5 mt-1 text-[14px] text-muted">These must match your PAN exactly.</p>
      <form onSubmit={next} noValidate className="space-y-4">
        <FormField label="Full name" htmlFor="k-name" error={errors.full_name} required className="mb-0">
          <Input id="k-name" invalid={!!errors.full_name} aria-invalid={!!errors.full_name} autoComplete="name" value={personal.full_name} onChange={set('full_name')} placeholder="As printed on PAN" />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Email" htmlFor="k-email" error={errors.email} required className="mb-0">
            <Input id="k-email" invalid={!!errors.email} aria-invalid={!!errors.email} type="email" autoComplete="email" value={personal.email} onChange={set('email')} placeholder="you@email.com" />
          </FormField>
          <FormField label="Phone" htmlFor="k-phone" error={errors.phone} required className="mb-0">
            <Input id="k-phone" invalid={!!errors.phone} aria-invalid={!!errors.phone} type="tel" inputMode="tel" autoComplete="tel" value={personal.phone} onChange={set('phone')} placeholder="10-digit number" />
          </FormField>
        </div>
        <FormField label="PAN number" htmlFor="k-pan" error={errors.pan_number} required hint="Format: ABCPE1234F" className="mb-0">
          <Input id="k-pan" invalid={!!errors.pan_number} aria-invalid={!!errors.pan_number} value={personal.pan_number} onChange={set('pan_number')} maxLength={10} className="uppercase" placeholder="ABCPE1234F" autoComplete="off" />
        </FormField>
        <div className="pt-2">
          <Button type="submit" size="lg" full>Continue</Button>
        </div>
      </form>
    </section>
  );
}
