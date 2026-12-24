import Markdown from './Markdown';

// Tithi's words in the website chat and the Help chat. A cheeky ask ("Pro free for life") gets
// Rupy's "Nahi" sticker: the server opens the reply with this exact line, and only when it is
// allowed (NAHI_LINE in server/services/bot/freeTalk.js; never on refunds or payments).
const NAHI = /^Nahi\.\n\n/;

export default function TithiReply({ text, ...markdown }) {
  const nahi = NAHI.test(text);
  return (
    <>
      {nahi && (
        <div className="mb-2 flex w-32 flex-col items-center rounded-lg bg-cream px-3 pb-2 pt-3">
          <img src="/brand/mascots/25-rupy-free-call-sideeye.webp" alt="Rupy the mascot, one eyebrow raised" width="320" height="302" className="h-auto w-24" />
          <span className="font-display text-2xl font-extrabold leading-tight text-maroon">Nahi.</span>
        </div>
      )}
      <Markdown source={nahi ? text.replace(NAHI, '') : text} {...markdown} />
    </>
  );
}
