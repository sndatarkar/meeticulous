import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import DOMPurify from 'dompurify';
import toast from 'react-hot-toast';
import { Button, cn, FieldError, Input, Textarea } from './ui';
import '../../styles/listing-overview.css';

// What people paste is often "example.com": make it a whole address. Anything that isn't a web, mail or
// phone link (javascript:, a typo) gives ''.
const wholeLink = (typed) => {
  const v = typed.trim();
  if (/^(mailto|tel):\S+$/i.test(v)) return v;
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return url.hostname.includes('.') ? url.href : '';
  } catch { return ''; }
};

export const RichEditor = ({ value, onChange, id, required, subject = "service" }) => {
  const ref = useRef(null);
  const isComposing = useRef(false);
  const picked = useRef(null); // the words to link: typing in the link box drops the selection
  const [link, setLink] = useState(null); // null = closed
  const [linkError, setLinkError] = useState('');

  // Re-sync on external value changes (e.g. Write-with-Bolt fills long_description
  // async after mount). The innerHTML !== value guard skips during normal typing —
  // onChange already set innerHTML to value, so they're equal and the caret is left
  // alone; it only fires when value is changed from outside the editor.
  useEffect(() => {
    if (isComposing.current) return;
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = DOMPurify.sanitize(value || '', { USE_PROFILES: { html: true } });
    }
  }, [value]);

  const exec = (cmd, val = null) => {
    document.execCommand(cmd, false, val);
    ref.current?.focus();
    onChange(ref.current?.innerHTML || '');
  };

  const tools = [
    { icon: '<b>B</b>',  title: 'Bold',          cmd: 'bold' },
    { icon: '<i>I</i>',  title: 'Italic',        cmd: 'italic' },
    { icon: '<u>U</u>',  title: 'Underline',     cmd: 'underline' },
    { icon: 'H2',        title: 'Heading 2',     cmd: 'formatBlock', val: 'h2' },
    { icon: 'H3',        title: 'Heading 3',     cmd: 'formatBlock', val: 'h3' },
    { icon: '¶',         title: 'Paragraph',     cmd: 'formatBlock', val: 'p' },
    { icon: '≡',         title: 'Bullet List',   cmd: 'insertUnorderedList' },
    { icon: '1.',        title: 'Ordered List',  cmd: 'insertOrderedList' },
  ];

  const handleLink = () => {
    const sel = window.getSelection();
    if (!sel?.toString() || !ref.current?.contains(sel.anchorNode)) { toast('Select some text first'); return; }
    picked.current = sel.getRangeAt(0).cloneRange();
    setLinkError('');
    setLink('');
  };
  const addLink = () => {
    const url = wholeLink(link);
    if (!url) { setLinkError('Enter a link, like https://example.com'); return; }
    const sel = window.getSelection();
    ref.current?.focus();
    sel.removeAllRanges();
    sel.addRange(picked.current);
    exec('createLink', url);
    setLink(null);
  };
  const onLinkKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addLink(); } // never sends the page's own form
    if (e.key === 'Escape') { e.stopPropagation(); setLink(null); ref.current?.focus(); }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 focus-within:ring-2 focus-within:ring-primary/30">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-1 border-b border-neutral-200 bg-neutral-50 p-2">
        {tools.map(t => (
          <button key={t.cmd + (t.val||'')} type="button" title={t.title}
            onMouseDown={e => { e.preventDefault(); exec(t.cmd, t.val || null); }}
            className="rounded px-2 py-1 text-xs font-medium text-neutral-600 transition-all hover:bg-white hover:shadow-sm"
            dangerouslySetInnerHTML={{ __html: t.icon }}/>
        ))}
        <button type="button" title="Link" onMouseDown={e => { e.preventDefault(); handleLink(); }}
          className="rounded px-2 py-1 text-xs font-medium text-neutral-600 transition-all hover:bg-white hover:shadow-sm">
          Link
        </button>
      </div>
      {link !== null && (
        <div className="flex flex-col gap-3 border-b border-neutral-200 bg-white p-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <Input id={`${id}-link`} type="text" inputMode="url" aria-label="Link address" placeholder="https://example.com" autoFocus
              invalid={!!linkError} aria-describedby={linkError ? `${id}-link-error` : undefined}
              value={link} onChange={(e) => { setLink(e.target.value); setLinkError(''); }} onKeyDown={onLinkKey} />
            <FieldError id={`${id}-link`} message={linkError} />
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={addLink}>Add link</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setLink(null)}>Cancel</Button>
          </div>
        </div>
      )}
      {/* Editable area */}
      <div
        ref={ref}
        id={id}
        aria-required={required}
        role="textbox"
        aria-label="Overview"
        aria-multiline="true"
        contentEditable
        suppressContentEditableWarning
        onCompositionStart={() => { isComposing.current = true; }}
        onCompositionEnd={() => { isComposing.current = false; onChange(ref.current?.innerHTML || ''); }}
        onInput={() => { if (!isComposing.current) onChange(ref.current?.innerHTML || ''); }}
        className="listing-overview min-h-[200px] max-w-none p-4 text-sm text-neutral-700 focus:outline-none"
        style={{ lineHeight: 1.7 }}
        data-placeholder={`Write a detailed overview of your ${subject}…`}
      />
      <style>{`[contenteditable]:empty:before{content:attr(data-placeholder);color:#B39A96;pointer-events:none;}`}</style>
    </div>
  );
};

// ─── Tag Input (inclusions / exclusions) ─────────────────────────────────────

export const TagInput = ({ id, required, value, onChange, placeholder, color = 'green' }) => {
  const [input, setInput] = useState('');
  const inputRef = useRef(null);
  // Brand: inclusions read positive (blush + maroon, the warm brand pair),
  // exclusions read muted/omitted (neutral) — not an off-palette green/red.
  const colors = {
    green: 'bg-blush text-maroon border-maroon/20',
    red:   'bg-neutral-100 text-neutral-600 border-neutral-300',
  };

  const add = (raw) => {
    const tag = raw.trim();
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setInput('');
  };

  const remove = (tag) => onChange(value.filter(t => t !== tag));

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input); }
    if (e.key === 'Backspace' && !input && value.length) remove(value[value.length - 1]);
  };

  return (
    <div className="flex cursor-text flex-wrap items-center gap-1.5"
      onClick={() => inputRef.current?.focus()}>
      {value.map(tag => (
        <span key={tag} className={cn('inline-flex max-w-full break-all items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium', colors[color])}>
          {tag}
          <button type="button" onClick={() => remove(tag)} className="hover:opacity-70">×</button>
        </span>
      ))}
      <input
        id={id}
        aria-required={required}
        aria-label={color === "green" ? "Included item" : "Excluded item"}
        ref={inputRef}
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => { if (input.trim()) add(input); }}
        placeholder={value.length === 0 ? placeholder : ''}
        className="basis-full text-sm text-neutral-700 placeholder-neutral-400"
      />
    </div>
  );
};

// ─── FAQ Builder ──────────────────────────────────────────────────────────────

export const FAQBuilder = ({ value, onChange, maxItems = Infinity, questionLimit, answerLimit }) => {
  const add = () => onChange([...value, { question: '', answer: '' }]);
  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));
  const update = (i, key, val) => {
    const next = [...value];
    next[i] = { ...next[i], [key]: val };
    onChange(next);
  };
  const moveUp = (i) => {
    if (i === 0) return;
    const next = [...value];
    [next[i-1], next[i]] = [next[i], next[i-1]];
    onChange(next);
  };
  const moveDown = (i) => {
    if (i === value.length - 1) return;
    const next = [...value];
    [next[i], next[i+1]] = [next[i+1], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {value.map((faq, i) => (
        <div key={i} className="rounded-xl bg-neutral-50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-500">FAQ {i + 1}</span>
            <div className="flex gap-1">
              <button type="button" aria-label={`Move FAQ ${i + 1} up`} onClick={() => moveUp(i)} disabled={i === 0}
                className="rounded p-1 text-neutral-400 transition-colors hover:bg-white hover:text-neutral-700 disabled:opacity-30">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7"/></svg>
              </button>
              <button type="button" aria-label={`Move FAQ ${i + 1} down`} onClick={() => moveDown(i)} disabled={i === value.length - 1}
                className="rounded p-1 text-neutral-400 transition-colors hover:bg-white hover:text-neutral-700 disabled:opacity-30">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/></svg>
              </button>
              <button type="button" aria-label={`Remove FAQ ${i + 1}`} onClick={() => remove(i)}
                className="rounded p-1 text-red-400 transition-colors hover:bg-red-50 hover:text-red-600">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
          </div>
          <Input aria-label={`Question ${i + 1}`} maxLength={questionLimit} type="text" value={faq.question} onChange={e => update(i, 'question', e.target.value)} placeholder="Question" className="mb-2 !border !border-neutral-200 !bg-white" />
          <Textarea aria-label={`Answer ${i + 1}`} maxLength={answerLimit} rows={3} value={faq.answer} onChange={e => update(i, 'answer', e.target.value)} placeholder="Answer" className="!border !border-neutral-200 !bg-white" />
        </div>
      ))}
      <button type="button" onClick={add} disabled={value.length >= maxItems} className="mt-1 flex items-center gap-2 text-sm font-medium text-primary transition-opacity hover:opacity-80">
        <Plus className="h-4 w-4" /> Add FAQ
      </button>
    </div>
  );
};
