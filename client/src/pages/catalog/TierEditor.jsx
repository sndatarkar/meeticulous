// Add / edit a membership tier on its own route:
//   /dashboard/memberships/tier/add-new     /dashboard/memberships/tier/edit/:id
// A tier = card design, name, price per month, a description and a perks
// checklist. Rules (server enforces the same): at most 3 tiers, at most 2 paid,
// at most 1 free — so a 3rd tier can only be the free one. A tier's type is
// fixed once created (the API never changes it).
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Plus, X } from 'lucide-react';
import {
  getMyMembership, addMembershipTier, updateMembershipTier, deleteMembershipTier,
} from '../../services/api';
import { useFeature } from '../../context/FeatureContext';
import PassHero from '../../components/membership/PassHero';
import { ColourPicker } from '../../components/membership/PassStylePicker';
import { formatInr } from '../../utils/membershipPricing';
import { passView } from '../../utils/memberPass';
import { PASS_FAMILIES, passStyleFor } from '../../utils/passStyles';
import { useAuth } from '../../context/AuthContext';
import { FormField, Input, Textarea, ConfirmSheet, cn, FieldError, FieldErrors, useFieldErrors } from '../../components/dashboard/ui';
import { EditorPage, EditorSection, KeptError, KeptSkeleton, IconAction, quietBtn } from './KeptKit';
import useFormDraft from '../../hooks/useFormDraft';
import { Toggle } from '../../components/dashboard/ui/v2';
import BenefitRows from './BenefitRows';
import SellerKycNotice from '../../components/dashboard/SellerKycNotice';

export const MAX_TIERS = 3;
export const MAX_PAID_TIERS = 2;
const MAX_PERKS = 12; // server sanitizePerks cap

/** What a new tier may be, given the tiers that exist. */
// Archived tiers are closed to new members and do not use a slot (the server counts the same way).
export function tierSlots(allTiers = [], { maxTiers = MAX_TIERS, maxPaidTiers = MAX_PAID_TIERS } = {}) {
  const tiers = allTiers.filter((t) => t.status !== 'archived');
  const paid = tiers.filter((t) => t.type === 'paid').length;
  const free = tiers.filter((t) => t.type === 'free').length;
  const room = tiers.length < maxTiers;
  return { paid: room && paid < maxPaidTiers, free: room && free < 1 };
}

const emptyForm = (type) => ({ name: '', type, status: 'draft', max_members: '', price_inr: '', price_inr_yearly: '', description: '', perks: [''], benefits: null });
const fromTier = (t) => ({
  status: t.status, max_members: t.max_members ?? '',
  name: t.name, type: t.type, price_inr: t.price_inr == null ? '' : String(t.price_inr),
  price_inr_yearly: t.price_inr_yearly == null ? '' : String(t.price_inr_yearly),
  description: t.description || '',
  perks: Array.isArray(t.perks) && t.perks.length ? [...t.perks] : [''],
  // null = this tier uses plain perks. A list = it says what is ready and what is coming.
  benefits: Array.isArray(t.benefits) && t.benefits.length ? t.benefits.map((b) => ({ note: '', key: '', ...b })) : null,
});

// What the yearly price saves a member, in the words the public card uses.
function yearlyHint({ price_inr: m, price_inr_yearly: y }) {
  const mo = Number(m) || 0;
  const yr = Number(y) || 0;
  if (!yr || !mo) return 'Leave blank for monthly billing only.';
  const save = mo * 12 - yr;
  if (save <= 0) return `Must be under ₹${(mo * 12).toLocaleString('en-IN')} (12 × monthly).`;
  return `Members save ₹${save.toLocaleString('en-IN')} a year (${Math.round((save / (mo * 12)) * 100)}% off).`;
}

export default function TierEditor() {
  const { id } = useParams();
  const isEdit = !!id;
  const [params] = useSearchParams();
  const previewOnly = import.meta.env.DEV && !isEdit && params.get('preview') === '1';
  const navigate = useNavigate();
  const on = useFeature('community_memberships');
  const back = '/dashboard/memberships';

  const [form, setForm] = useState(null);
  const { user } = useAuth() || {};
  const [programData, setProgramData] = useState(null);
  const [styleLock, setStyleLock] = useState(null); // what the server says is locked
  const [base, setBase] = useState(null); // the form as it opened
  const [slots, setSlots] = useState({ paid: false, free: false });
  const [status, setStatus] = useState('loading'); // loading | ready | missing | full | noProgram | error
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [limits, setLimits] = useState({ maxTiers: MAX_TIERS, maxPaidTiers: MAX_PAID_TIERS });
  const [entitlements, setEntitlements] = useState({});
  const [canBenefit, setCanBenefit] = useState(false); // the database has v3.273
  const [offerArchive, setOfferArchive] = useState(null); // the server's reason a delete is not possible

  const load = () => {
    setStatus('loading');
    getMyMembership()
      .then(({ data }) => {
        const program = data?.program;
        if (!program) { setStatus('noProgram'); return; }
        setProgramData(program);
        setStyleLock(data.style_lock || null);
        setCanBenefit('tagline' in program);
        const tiers = program.tiers || [];
        const max = { maxTiers: Number(data?.max_tiers) || MAX_TIERS, maxPaidTiers: Number(data?.max_paid_tiers) || MAX_PAID_TIERS };
        setLimits(max);
        setEntitlements(data?.entitlements || {});
        if (isEdit) {
          const hit = tiers.find((t) => String(t.id) === String(id));
          if (!hit) { setStatus('missing'); return; }
          setForm(fromTier(hit)); setBase(fromTier(hit)); setStatus('ready'); return;
        }
        const s = previewOnly ? { paid: true, free: true } : tierSlots(tiers, max);
        setSlots(s);
        if (!s.paid && !s.free) { setStatus('full'); return; }
        const empty = emptyForm(s.paid ? 'paid' : 'free');
        setForm(empty); setBase(empty); setStatus('ready');
      })
      .catch(() => setStatus('error'));
  };
  useEffect(() => { if (on) load(); }, [on, id, previewOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = useFormDraft({
    name: `tier:${isEdit ? `edit:${id}` : 'new'}`, base, value: form, restore: setForm, ready: !previewOnly && status === 'ready',
  });
  const cancel = () => { if (!previewOnly) draft.clear(); navigate(back); };
  const fields = useFieldErrors(() => {
    const paid = form.type === 'paid';
    const price = Number(form.price_inr);
    const yearly = paid && form.price_inr_yearly !== '' ? Number(form.price_inr_yearly) : null;
    return {
      'tier-name': !form.name.trim() && 'Give the tier a name',
      'tier-price': paid && !(price > 0) && 'Set a monthly price for the paid tier',
      'tier-price-yearly': yearly != null && price > 0 && !(yearly > price && yearly < price * 12)
        && `Yearly price must be between one month and 12 months (under ₹${(price * 12).toLocaleString('en-IN')})`,
      'tier-desc': !form.description.trim() && 'Add a tier description.',
      'tier-perks': form.benefits
        ? !form.benefits.some((b) => b.text.trim()) && 'Add at least one benefit.'
        : !form.perks.some((p) => p.trim()) && 'Add at least one perk.',
    };
  });

  if (!on || status === 'noProgram' || status === 'full') return <Navigate to={back} replace />;

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));
  const setPerk = (i, v) => setForm((s) => ({ ...s, perks: s.perks.map((p, idx) => (idx === i ? v : p)) }));
  const addPerk = () => setForm((s) => ({ ...s, perks: [...s.perks, ''] }));
  const removePerk = (i) => setForm((s) => ({ ...s, perks: s.perks.length > 1 ? s.perks.filter((_, idx) => idx !== i) : [''] }));

  const dropPickedColour = () => setForm(({ pass_colourway, ...rest }) => rest); // eslint-disable-line no-unused-vars

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (previewOnly) return;
    const written = (form.benefits || []).filter((b) => b.text.trim());
    const payload = {
      name: form.name.trim(),
      status: form.status ?? current?.status ?? 'draft',
      max_members: form.max_members === '' ? null : Number(form.max_members ?? current?.max_members) || null,
      price_inr: form.type === 'paid' ? Number(form.price_inr) : null,
      // Optional. Empty = monthly only; members then see no Monthly/Yearly toggle.
      ...(form.type === 'paid' ? { price_inr_yearly: form.price_inr_yearly === '' ? null : Number(form.price_inr_yearly) } : {}),
      perks: form.benefits ? [] : form.perks.map((p) => p.trim()).filter(Boolean),
      ...(form.benefits ? { benefits: written.map(({ text, status, note, key }) => ({ text: text.trim(), status, ...(note?.trim() && { note: note.trim() }), ...(key && { key }) })) } : {}),
      description: form.description.trim() || null,
      // On edit, only a colour the host changed: a locked tier refuses anything else.
      ...((!isEdit || selected !== original) && { pass_colourway: selected }),
    };
    if (fields.stop(e.currentTarget)) return;
    setSaving(true);
    try {
      if (isEdit) await updateMembershipTier(id, payload);
      else await addMembershipTier({ ...payload, type: form.type });
      toast.success(isEdit ? 'Tier saved' : payload.status === 'live' ? 'Tier added' : 'Tier saved as draft');
      draft.clear();
      navigate(back);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save tier');
      // Someone joined while the form was open: put the saved colour back and show the lock.
      if (err?.response?.data?.style_locked) {
        dropPickedColour();
        setStyleLock((known) => ({ ...known, tiers: [...(known?.tiers || []), current.id] })); // holds if the reload fails
        getMyMembership()
          .then(({ data }) => {
            if (data?.program) setProgramData(data.program);
            setStyleLock((known) => data?.style_lock || known);
          })
          .catch(() => {});
      }
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    try { await deleteMembershipTier(id); draft.clear(); toast.success('Tier deleted'); navigate(back); }
    catch (err) {
      setConfirmDelete(false); // or it would sit under the archive offer
      const d = err?.response?.data;
      if (d?.archive) setOfferArchive(d.message); // people or posts depend on it
      else toast.error(d?.message || 'Could not delete');
    }
  };
  const doArchive = async () => {
    try { await updateMembershipTier(id, { status: 'archived' }); draft.clear(); toast.success('Tier archived'); navigate(back); }
    catch (err) { setOfferArchive(null); toast.error(err?.response?.data?.message || 'Could not archive'); }
  };

  const page = (body) => (
    <EditorPage back={back} backLabel="Memberships"
      title={isEdit ? (form?.name.trim() || 'Edit tier') : 'New tier'}
      sub={previewOnly ? 'Preview only. Try the form without creating a tier.' : isEdit ? 'Members see changes as soon as you save.' : `Members pick a tier when they join. Up to ${limits.maxPaidTiers} paid tiers, plus 1 free.`}
      formId="tier-form" saveDisabled={previewOnly} saving={saving} saveLabel={isEdit ? 'Save changes' : 'Add tier'}
      draft={previewOnly ? null : draft} onCancel={cancel} onDelete={isEdit && status === 'ready' ? () => setConfirmDelete(true) : undefined}
      deleteLabel="Delete tier">
      {body}
    </EditorPage>
  );

  if (status === 'loading') return page(<KeptSkeleton rows={4} />);
  if (status === 'error') return page(<KeptError what="membership" onRetry={load} />);
  if (status === 'missing') return page(<KeptError what="tier (it may have been deleted)" onRetry={() => navigate(back)} />);

  const current = programData.tiers?.find(t => String(t.id) === id);
  const tiers = programData.tiers || [];
  const position = current?.position ?? tiers.length;
  const [family, original] = passStyleFor(programData.pass_family, current?.pass_colourway, position).split('-');
  const designs = PASS_FAMILIES.find(item => item.id === family);
  const choices = designs.colourways.slice(0, Math.max(MAX_TIERS, limits.maxTiers));
  const used = new Set();
  tiers.forEach((tier, index) => {
    if (tier === current) return;
    const colour = passStyleFor(family, tier.pass_colourway, tier.position ?? index).split('-')[1];
    used.add(colour);
  });
  const preferred = form.type === 'free' ? choices : [...choices.slice(1), choices[0]];
  const startsOn = isEdit ? original : previewOnly ? preferred[0]
    : [...preferred, ...designs.colourways].find(colour => !used.has(colour)) || designs.colourways[0];
  // A lock that could not be read counts as locked. A new tier has no members, so it is never locked.
  const colourLocked = isEdit && (!styleLock || styleLock.tiers.includes(current?.id));
  // A locked tier keeps the saved colour, even when restoring an older form draft.
  const selected = !colourLocked && designs.colourways.includes(form.pass_colourway) ? form.pass_colourway : startsOn;
  const usedBy = {};
  tiers.forEach((tier, index) => {
    if (tier === current || tier.status === 'archived') return;
    usedBy[passStyleFor(family, tier.pass_colourway, tier.position ?? index).split('-')[1]] = tier.name;
  });
  const preview = passView({
    program: programData,
    host: { name: user?.name || user?.first_name || programData.name, avatar_url: user?.profile_image },
    tier: { ...form, name: form.name.trim() || 'Tier name', position, pass_colourway: selected,
      perks: (form.benefits ? form.benefits.filter(b => b.status === 'active').map(b => b.text) : form.perks).map(p => p.trim()).filter(Boolean) },
  });
  const typeBtn = (t, label, enabled) => (
    <button type="button" disabled={!enabled} aria-pressed={form.type === t} onClick={() => set('type', t)}
      className={cn('h-11 flex-1 rounded-full px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none',
        form.type === t ? 'bg-maroon text-white' : 'bg-cream text-muted hover:bg-blush hover:text-maroon')}>
      {label}
    </button>
  );

  return page(<>
    <FieldErrors value={fields}>
    <form id="tier-form" onSubmit={handleSubmit} noValidate onInput={fields.onInput} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,1.25fr)]">
      <EditorSection title="Tier">
        {!isEdit && (
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Type</p>
            <div className="flex gap-2">
              {typeBtn('paid', 'Paid', slots.paid)}
              {typeBtn('free', 'Free', slots.free)}
            </div>
            {(!slots.paid || !slots.free) && (
              <p className="mb-0 mt-2 text-sm text-muted">
                {!slots.paid ? `You already have ${limits.maxPaidTiers} paid tiers, so this one is free.` : 'You already have a free tier.'}
              </p>
            )}
          </div>
        )}
        {/* Back on the starting colour is no change at all, so no draft is kept for it. */}
        <ColourPicker family={family} value={selected} locked={colourLocked} unread={!styleLock} usedBy={usedBy}
          onChange={(colour) => (colour === startsOn ? dropPickedColour() : set('pass_colourway', colour))} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField required label="Name" htmlFor="tier-name" className="mb-0">
            <Input id="tier-name" required maxLength={80} placeholder="e.g. Inner circle" value={form.name} onChange={(e) => set('name', e.target.value)} />
          </FormField>
          {form.type === 'paid' ? (
            <FormField required label="Price (₹ / month)" htmlFor="tier-price" className="mb-0">
              <Input id="tier-price" type="number" inputMode="numeric" min={1} required value={form.price_inr} onChange={(e) => set('price_inr', e.target.value)} />
            </FormField>
          ) : (
            <div>
              <p className="mb-1 text-sm font-semibold text-ink">Price</p>
              <p className="mb-0 text-sm text-muted">Free. Anyone signed in can join.</p>
            </div>
          )}
          {form.type === 'paid' && (
            <FormField
              label="Yearly price (₹, optional)"
              htmlFor="tier-price-yearly"
              hint={yearlyHint(form)}
              className="mb-0 md:col-start-1"
            >
              <Input id="tier-price-yearly" type="number" inputMode="numeric" min={1} placeholder="e.g. 4999" value={form.price_inr_yearly} onChange={(e) => set('price_inr_yearly', e.target.value)} />
            </FormField>
          )}
          <FormField label="Maximum members (optional)" htmlFor="tier-cap" hint="Leave blank for unlimited members."
            className={cn('mb-0', form.type === 'free' && 'md:col-span-2')}>
            <Input id="tier-cap" type="number" inputMode="numeric" min={1} step={1} placeholder="Unlimited"
              value={form.max_members ?? current?.max_members ?? ''} onChange={e => set('max_members', e.target.value)} />
          </FormField>
        </div>
        <SellerKycNotice paid={form.type === 'paid'} />
        <FormField required label="Description" htmlFor="tier-desc" hint="Who this tier is for, in a sentence or two." className="mb-0">
          <Textarea required id="tier-desc" rows={3} maxLength={600} value={form.description} onChange={(e) => set('description', e.target.value)} />
        </FormField>
      </EditorSection>

      <aside className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:row-span-2">
        <EditorSection title="Live preview">
          <div className="tier-preview [overflow-wrap:anywhere]">
            <PassHero view={preview} headingId="tier-preview-name"
              description={form.description.trim() || programData.blurb}
              crumb={<span className="ph-crumb-link"><ArrowLeft size={16} /> All memberships / <b>{preview.tierName}</b></span>}
              buy={<>
                <div className="ph-buy-price">
                  <strong>{form.type === 'free' ? 'Free' : Number(form.price_inr) > 0 ? formatInr(form.price_inr) : 'Set price'}</strong>
                  <span>{form.type === 'free' ? '/ forever' : '/ month'}</span>
                </div>
                <p className="ph-buy-note">
                  {form.type === 'free' ? 'No card needed' : Number(form.price_inr_yearly) > 0
                    ? `Monthly or ${formatInr(form.price_inr_yearly)}/year` : 'Billed monthly'}
                </p>
                <span className="ph-join" style={{ cursor: 'default' }}>{form.type === 'free' ? 'Join free' : 'Subscribe'}</span>
              </>}
            />
          </div>
        </EditorSection>
      </aside>

      {form.benefits ? (
        <EditorSection title="Benefits *" sub="Each tier also gets everything in the cheaper ones, so write a benefit once.">
          <div id="tier-perks"><BenefitRows rows={form.benefits} entitlements={entitlements} paid={form.type === 'paid'} onChange={(benefits) => set('benefits', benefits)} /></div>
          <FieldError id="tier-perks" />
        </EditorSection>
      ) : (
      <EditorSection title="Perks *" sub="Add at least one perk.">
        <ul id="tier-perks" className="flex flex-col gap-2">
          {form.perks.map((p, i) => (
            <li key={i} className="flex items-center gap-1">
              <Input required={i === 0 && !form.perks.some(perk => perk.trim())} aria-label={`Perk ${i + 1}`} maxLength={200} placeholder="e.g. Monthly group call" value={p} onChange={(e) => setPerk(i, e.target.value)} />
              <IconAction icon={X} label={`Remove perk ${i + 1}`} onClick={() => removePerk(i)} />
            </li>
          ))}
        </ul>
        <FieldError id="tier-perks" />
        {form.perks.length < MAX_PERKS && (
          <button type="button" onClick={addPerk} className={quietBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add perk</button>
        )}
        {/* One way: a tier that has said "coming" should not go back to a plain list. */}
        {canBenefit && <button type="button" className={quietBtn} onClick={() => set('benefits', form.perks.filter((p) => p.trim() || form.perks.length === 1).map((text) => ({ text, status: 'coming', note: '', key: '' })))}>
          Say what is ready and what is coming
        </button>}
      </EditorSection>
      )}
      <section className="flex items-center justify-between gap-4 rounded-xl bg-white p-5 sm:p-6">
        <h2 className="mb-0 font-display text-lg font-bold text-ink sm:text-xl">Visibility</h2>
        <Toggle label="Visibility" checked={(form.status ?? current?.status) === 'live'}
          onChange={visible => set('status', visible ? 'live' : 'draft')} />
      </section>
    </form>
    </FieldErrors>
    <ConfirmSheet open={confirmDelete} danger title="Delete tier?"
      message={`"${form.name}" will be removed.`} confirmLabel="Delete" onConfirm={doDelete} onClose={() => setConfirmDelete(false)} />
    <ConfirmSheet open={!!offerArchive} title="Archive it instead?"
      message={offerArchive || ''} confirmLabel="Archive tier" onConfirm={doArchive} onClose={() => setOfferArchive(null)} />
  </>);
}
