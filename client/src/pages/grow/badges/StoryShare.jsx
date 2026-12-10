// "Share as story" — preview of the 1080×1920 image in a phone frame, then
// the phone's share sheet (Instagram, WhatsApp Status, LinkedIn) or a download.
import { useEffect, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../../components/dashboard/ui/v2';
import { card } from '../GrowShell';
import { pageUrl } from '../growModel';
import { fmtDate } from './badgeModel';
import { drawStory, shareStory } from './storyImage';

// `bare`: inside the phone's bottom sheet — no card of its own, stacked.
export default function StoryShare({ badge, hostName, username, bare = false }) {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = pageUrl(username) || '';
  const canShareFiles = typeof navigator !== 'undefined' && !!navigator.canShare;

  useEffect(() => {
    let alive = true;
    setReady(false);
    if (canvas.current) {
      drawStory(canvas.current, { badge, hostName, dateText: fmtDate(badge.assigned_at), pageUrl: url })
        .then(() => { if (alive) setReady(true); })
        .catch(() => {});
    }
    return () => { alive = false; };
  }, [badge, hostName, url]);

  const share = async () => {
    setBusy(true);
    try {
      const how = await shareStory(canvas.current, {
        fileName: `${badge.slug}-story.png`, title: `I just earned ${badge.name}`, url,
      });
      if (how === 'downloaded') toast.success('Story saved. Post it from your phone.');
    } catch {
      toast.error("Couldn't make the image. Try again.");
    } finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="bdg-story" className={bare ? 'pt-1' : cn(card, 'border border-pink-200 p-5 sm:p-8')}>
      <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-10">
        <div className="bdg-phone mx-auto">
          <canvas ref={canvas} width={1080} height={1920} role="img" aria-label={`Story image: I just earned ${badge.name}`} />
        </div>
        <div className="min-w-0 text-center sm:text-left">
          <h2 id="bdg-story" className="mb-0 font-display text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-maroon">Your story is ready</h2>
          <p className="mx-auto mb-0 mt-2 max-w-[46ch] text-[15px] text-muted sm:mx-0">
            Sized for Instagram, WhatsApp Status and LinkedIn stories. Add your page link as a sticker so people can book you.
          </p>
          {/* In the sheet the button sticks to the bottom (thumb zone), full width,
              so it's reachable on a short phone without scrolling past the preview. */}
          <div className={bare
            ? 'sticky bottom-0 -mx-4 mt-5 bg-white px-4 pb-1 pt-3'
            : 'mt-5 flex flex-wrap justify-center gap-3 sm:justify-start'}>
            <button type="button" className={cn('bdg-btn', bare && 'w-full')} onClick={share} disabled={!ready || busy}>
              {canShareFiles ? <Share2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
              {canShareFiles ? 'Share to story' : 'Download image'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
