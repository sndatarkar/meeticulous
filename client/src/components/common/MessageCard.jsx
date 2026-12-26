import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { analytics, EVENTS } from '../../services/analytics';

/**
 * One ready-to-send message with a copy button. Used on /templates and by the
 * `messages` block in blog posts. `lang` marks a message in another language ('hi').
 */
export default function MessageCard({ title, text, lang }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // clipboard blocked: the text is on the page to select by hand
    }
    analytics.track(EVENTS.TEMPLATE_COPIED, { path: window.location.pathname, title });
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };
  return (
    <li className="flex flex-col rounded-xl bg-white p-5 sm:p-6">
      <h3 className="font-display text-lg font-extrabold text-ink">{title}</h3>
      <p lang={lang} className="mt-3 flex-1 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{text}</p>
      <button type="button" onClick={copy} aria-label={`Copy: ${title}`} className="mt-btn mt-btn--secondary mt-btn--s mt-5 self-start">
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
        <span aria-live="polite">{copied ? 'Copied' : 'Copy message'}</span>
      </button>
    </li>
  );
}
