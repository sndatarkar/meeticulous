import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { getSpaces, adminPatchSpace } from '../../../services/communityApi';
import { Btn, Card, SkeletonRows } from '../../../components/admin/ui';
import { Field, FIELD, H2, LoadError } from '../pageBits';
import { canModerate, errMsg } from './shared';
import MeetDropdown from '../../../components/ui/MeetDropdown';


function SpaceForm({ s, can }) {
  const [f, setF] = useState({ name: s.name, description: s.description || '', post_policy: s.post_policy, reply_policy: s.reply_policy });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = async () => {
    try { await adminPatchSpace(s.key, { ...f, description: f.description || null }); toast.success('Saved'); } catch (e) { toast.error(errMsg(e)); }
  };
  const id = (k) => `${s.key}-${k}`;
  return (
    <Card className="grid gap-4 sm:grid-cols-2">
      <h2 className={`${H2} sm:col-span-2`}>{s.name}</h2>
      <Field label="Name"><input value={f.name} maxLength={60} onChange={set('name')} disabled={!can} className={FIELD} /></Field>
      <Field label="Description"><input value={f.description} maxLength={300} onChange={set('description')} disabled={!can} className={FIELD} /></Field>
      <label htmlFor={id('post')} className="text-[12px] adm-t3">Who can post
        <MeetDropdown id={id('post')} ariaLabel="Who can post" value={f.post_policy} onChange={(v) => setF((p) => ({ ...p, post_policy: v }))} disabled={!can} className="w-full"
          options={['everyone', 'hosts', 'official'].map((p) => ({ value: p, label: p }))} /></label>
      <label htmlFor={id('reply')} className="text-[12px] adm-t3">Who can reply
        <MeetDropdown id={id('reply')} ariaLabel="Who can reply" value={f.reply_policy} onChange={(v) => setF((p) => ({ ...p, reply_policy: v }))} disabled={!can} className="w-full"
          options={['everyone', 'hosts'].map((p) => ({ value: p, label: p }))} /></label>
      {can && <div><Btn size="sm" onClick={save}>Save {s.key}</Btn></div>}
    </Card>
  );
}

export default function SpacesTab() {
  const [spaces, setSpaces] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); getSpaces().then((d) => setSpaces(d.spaces || [])).catch(() => setFailed(true)); }, []);
  useEffect(() => { load(); }, [load]);
  if (failed) return <LoadError onRetry={load}>Could not load the spaces.</LoadError>;
  if (!spaces) return <SkeletonRows rows={5} />;
  const can = canModerate();
  return <div className="space-y-3">{spaces.map((s) => <SpaceForm key={s.key} s={s} can={can} />)}</div>;
}
