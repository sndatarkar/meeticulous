import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useKyc } from '../../context/KycContext';
import { FormField, Input, Select, Button } from '../../components/dashboard/ui';
import { bankErrors } from './kycRules';

export default function KycBank() {
  const { bank, setBank } = useKyc();
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  // Typed twice because a wrong digit sends payouts to someone else. Stays on this
  // screen only; coming Back to a number already confirmed doesn't ask again.
  const [confirmAccount, setConfirmAccount] = useState(bank.account_number);
  const clear = (k) => setErrors((x) => ({ ...x, [k]: undefined }));
  const set = (k) => (e) => { setBank((b) => ({ ...b, [k]: e.target.value })); clear(k); };

  const next = (e) => {
    e.preventDefault();
    const found = bankErrors(bank, confirmAccount);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBank((b) => ({ ...b, ifsc: b.ifsc.trim().toUpperCase(), account_number: b.account_number.replace(/\s/g, '') }));
    navigate('/dashboard/kyc/flow/address');
  };

  return (
    <section className="rounded-[24px] bg-white p-5 sm:p-6">
      <h2 className="mb-0 font-display text-[18px] font-bold tracking-[-0.02em] text-ink sm:text-[20px]">Bank account</h2>
      <p className="mb-5 mt-1 text-[14px] text-muted">Payouts are sent to this account after verification.</p>
      <form onSubmit={next} noValidate className="space-y-4">
        <FormField label="Account holder name" htmlFor="b-holder" error={errors.holder_name} required className="mb-0">
          <Input id="b-holder" invalid={!!errors.holder_name} aria-invalid={!!errors.holder_name} value={bank.holder_name} onChange={set('holder_name')} placeholder="As per bank records" />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Bank name" htmlFor="b-bank" error={errors.bank_name} required className="mb-0">
            <Input id="b-bank" invalid={!!errors.bank_name} aria-invalid={!!errors.bank_name} value={bank.bank_name} onChange={set('bank_name')} placeholder="e.g. HDFC Bank" />
          </FormField>
          <FormField label="Branch" htmlFor="b-branch" className="mb-0">
            <Input id="b-branch" value={bank.branch} onChange={set('branch')} placeholder="Optional" />
          </FormField>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Account number" htmlFor="b-acct" error={errors.account_number} required className="mb-0">
            <Input id="b-acct" invalid={!!errors.account_number} aria-invalid={!!errors.account_number} inputMode="numeric" value={bank.account_number} onChange={set('account_number')} placeholder="Account number" autoComplete="off" />
          </FormField>
          <FormField label="Confirm account number" htmlFor="b-acct2" error={errors.confirm_account} required className="mb-0">
            <Input id="b-acct2" invalid={!!errors.confirm_account} aria-invalid={!!errors.confirm_account} inputMode="numeric" value={confirmAccount} onChange={(e) => { setConfirmAccount(e.target.value); clear('confirm_account'); }} placeholder="Type it again" autoComplete="off" />
          </FormField>
        </div>
        <FormField label="IFSC" htmlFor="b-ifsc" error={errors.ifsc} required hint="Format: ABCD0123456" className="mb-0">
          <Input id="b-ifsc" invalid={!!errors.ifsc} aria-invalid={!!errors.ifsc} value={bank.ifsc} onChange={set('ifsc')} maxLength={11} className="uppercase" placeholder="HDFC0001234" />
        </FormField>
        <FormField label="Account type" htmlFor="b-type" required className="mb-0">
          <Select id="b-type" value={bank.account_type} onChange={set('account_type')}>
            <option value="savings">Savings</option>
            <option value="current">Current</option>
          </Select>
        </FormField>

        <div className="flex gap-3 pt-2">
          <Button type="button" size="lg" variant="outline" full onClick={() => navigate('/dashboard/kyc/flow/start')}>Back</Button>
          <Button type="submit" size="lg" full>Continue</Button>
        </div>
      </form>
    </section>
  );
}
