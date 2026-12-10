// "Get booking alerts on this phone" — the Web Push opt-in (flag web_push).
// States: iOS Safari tab → Add-to-Home-Screen guide (iOS only pushes to the
// installed app) · not asked → Enable · on → Turn off · blocked → how to unblock.
// Renders nothing when the flag is off or the browser can't do push.
import { BellRing, Share, SquarePlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import usePushState from '../../hooks/usePushState';
import { useFeatures } from '../../context/FeatureContext';
import { getMarketingOptIn, setMarketingOptIn } from '../../utils/push';

// "Offers & tips" switch (marketing push). Hidden until marketing_push is ON
// (strict: FeatureContext fails open). Saves straight away; reverts on failure.
export function OffersSwitch() {
  const on = useFeatures().flags.marketing_push === true;
  const [checked, setChecked] = useState(null); // null = loading
  useEffect(() => { if (on) getMarketingOptIn().then(setChecked); }, [on]);
  if (!on || checked === null) return null;
  const toggle = async (e) => {
    const next = e.target.checked;
    setChecked(next);
    if (!(await setMarketingOptIn(next))) setChecked(!next);
  };
  return (
    <label className="mt-switch mt-3">
      <input type="checkbox" checked={checked} onChange={toggle} />
      <span className="mt-switch__track" aria-hidden="true" />
      Offers &amp; tips from Meeticulous (max 1 a day)
    </label>
  );
}

// Add-to-Home-Screen steps (iPhone only pushes to the installed app). Shared with PushPrompt.
export const IosInstallSteps = () => (
  <ol className="mb-0 mt-2 flex list-none flex-col gap-1.5 p-0 text-[14px] text-ink">
    <li className="flex items-center gap-2">1. Tap <Share className="h-4 w-4 text-maroon" aria-label="Share" /> in Safari</li>
    <li className="flex items-center gap-2">2. Choose <SquarePlus className="h-4 w-4 text-maroon" aria-hidden="true" /> Add to Home Screen</li>
    <li>3. Open Meeticulous from the new icon and turn alerts on</li>
  </ol>
);

const Card = ({ children }) => (
  <section aria-labelledby="push-card-title" className="flex items-start gap-3 rounded-2xl bg-white p-4 lg:p-5">
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blush text-maroon" aria-hidden="true">
      <BellRing className="h-5 w-5" strokeWidth={2} />
    </span>
    <div className="min-w-0 flex-1">{children}</div>
  </section>
);
const Title = ({ children }) => <h2 id="push-card-title" className="mb-0 text-[15px] font-semibold text-ink">{children}</h2>;
const Sub = ({ children }) => <p className="mb-0 mt-1 text-[14px] text-muted">{children}</p>;

export default function EnablePushCard() {
  const { kind, state, turnOn, turnOff } = usePushState();

  if (kind === 'off' || kind === 'unsupported') return null;

  if (kind === 'ios-tab') {
    return (
      <Card>
        <Title>Get booking alerts on your iPhone</Title>
        <Sub>iPhone only sends alerts to the Meeticulous app on your Home Screen. It takes 10 seconds:</Sub>
        <IosInstallSteps />
      </Card>
    );
  }

  if (state === 'on') {
    return (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <Title>Booking alerts are on</Title>
            <Sub>This device gets new bookings, changes and reminders.</Sub>
          </div>
          <button type="button" onClick={turnOff} className="mt-btn mt-btn--ghost mt-btn--s">Turn off</button>
        </div>
        <OffersSwitch />
      </Card>
    );
  }

  if (state === 'denied') {
    return (
      <Card>
        <Title>Alerts are blocked on this device</Title>
        <Sub>Allow notifications for meeticulous.com in your browser or phone settings, then reload.</Sub>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <Title>Get booking alerts on this device</Title>
          <Sub>{state === 'error' ? 'That didn’t work. Try again in a moment.' : 'Know the moment someone books, cancels or reschedules — even with Meeticulous closed.'}</Sub>
        </div>
        <button type="button" onClick={turnOn} disabled={state === 'busy'} className="mt-btn mt-btn--s">
          {state === 'busy' ? 'Turning on…' : 'Turn on'}
        </button>
      </div>
    </Card>
  );
}
