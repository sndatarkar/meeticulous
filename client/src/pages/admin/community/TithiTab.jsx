import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminGetTithiIdeas, adminSaveTithiIdeas } from '../../../services/communityApi';
import { Btn, Card, Skeleton } from '../../../components/admin/ui';
import { toastError } from '../../../utils/toastError';
import { canModerate, errMsg } from './shared';

const toLines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);

// Ideas for the two posts Tithi writes each day (server: services/community/tithiPosts.js).
// She takes the top line, posts it in her own words, and it leaves the list.
export default function TithiTab() {
  const [saved, setSaved] = useState(null); // the list as the server has it
  const [enabled, setEnabled] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const show = (ideas) => { setSaved(ideas); setText(ideas.join('\n')); };
  useEffect(() => {
    adminGetTithiIdeas().then((d) => { setEnabled(!!d.enabled); show(d.ideas || []); }).catch((e) => setError(errMsg(e)));
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      show((await adminSaveTithiIdeas(toLines(text), saved)).ideas);
      toast.success('Ideas saved');
    } catch (e) {
      const now = e?.response?.data?.ideas;
      if (e?.response?.status === 409 && now) {
        // She used one while this page was open: keep the edits, minus what she already posted.
        const used = saved.filter((i) => !now.includes(i));
        setSaved(now);
        setText(toLines(text).filter((l) => !used.includes(l)).join('\n'));
        toast.error('Tithi just used an idea. The list is updated, please save again.');
      } else toastError(e, 'Could not save the ideas');
    } finally { setBusy(false); }
  };

  if (error) return <p role="alert" className="text-[12.5px] text-error-fg">Could not load the ideas: {error}</p>;
  if (!saved) return <Skeleton className="h-40" />;
  const can = canModerate();
  const count = toLines(text).length;
  return (
    <Card className="!p-4 space-y-3 text-[12.5px] adm-t2">
      <label htmlFor="tithi-ideas" className="block text-[14px] font-semibold adm-t1">Ideas for Tithi</label>
      <p id="tithi-ideas-help">
        One idea per line. Tithi takes the top one for her next post (a tip about 10 am, a conversation about 6:30 pm)
        and writes it in her own words. Used ideas leave the list. With no ideas left, she picks the topic herself.
        For a poll, write “poll” in the line.
      </p>
      <textarea id="tithi-ideas" aria-describedby="tithi-ideas-help" className="fb-input w-full" rows={10} value={text} disabled={!can}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Offer a free 15 minute call to new clients, and how to end it well\nPoll: morning person or night owl?'} />
      <div className="flex items-center justify-between gap-3">
        <span>
          {count} {count === 1 ? 'idea' : 'ideas'} waiting.{' '}
          {enabled ? 'Her daily posts are on.' : 'Her daily posts are off: turn on “Tithi Daily Posts” in Feature Status.'}
        </span>
        {can && <Btn size="sm" className="shrink-0 whitespace-nowrap" onClick={save} disabled={busy || text === saved.join('\n')}>{busy ? 'Saving…' : 'Save ideas'}</Btn>}
      </div>
    </Card>
  );
}
