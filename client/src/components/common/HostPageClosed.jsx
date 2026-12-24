// The one screen for every public URL of a host whose page is shut: a grey banner, a grey
// avatar with an icon, a heading and a sentence. Nothing of the host and no way on, by design
// (founder, 2026-12-24). `code` is the API's reason (utils/fetchError closedReason). `children`:
// only what a buyer needs, the lost download link or the course sign-in line.
import { useEffect, useLayoutEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Ban, Lock } from 'lucide-react';
import Seo from './Seo';
import { useHideChrome } from '../../context/ChromeContext';
import { ogCard } from '../../config/ogImages';
import { forgetHost } from '../../utils/hostSeed';
import { HOST_SUSPENDED } from '../../utils/fetchError';

const SUSPENDED = { Icon: Ban, heading: 'Account suspended', title: 'Account suspended', text: 'This account is suspended for violating Meeticulous policies.' };
// Closed by the host: must never hint at a suspension.
const CLOSED = { Icon: Lock, heading: 'This page is closed', title: 'Page closed', text: 'The host has closed this page.' };

export default function HostPageClosed({ code, children }) {
  const { profileSlug, username } = useParams();
  const slug = profileSlug || username;
  const { Icon, heading, title, text } = code === HOST_SUSPENDED ? SUSPENDED : CLOSED;
  useHideChrome();
  useLayoutEffect(() => { forgetHost(slug); }, [slug]);
  // A page baked before the host left carries their address and structured data in <head>.
  useEffect(() => {
    document.head.querySelectorAll('link[rel="canonical"], meta[property="og:url"], script[type="application/ld+json"]')
      .forEach((el) => el.remove());
  }, []);

  // grayscale: the kit's neutrals are warm, and this screen should read as plain grey.
  return (
    <div className="min-h-screen bg-cream text-ink">
      <Seo title={`${title} · Meeticulous`} description={text} image={ogCard('home')} robots="noindex, nofollow, noarchive" />
      <div className="h-32 bg-neutral-200 grayscale sm:h-48" aria-hidden="true" />
      <div className="mx-auto max-w-2xl px-5 pb-16 sm:px-8">
        <div className="-mt-12 grid h-24 w-24 place-items-center rounded-full border-4 border-cream bg-neutral-300 text-neutral-600 grayscale sm:-mt-16 sm:h-32 sm:w-32" aria-hidden="true">
          <Icon size={32} strokeWidth={2} />
        </div>
        <h1 className="mt-5 font-display text-[28px] leading-tight text-ink sm:text-[34px]">{heading}</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-muted">{text}</p>
        {children && <div className="mt-8 max-w-md">{children}</div>}
      </div>
    </div>
  );
}
