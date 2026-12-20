import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { QrCode } from './QrCodeStyles';
import { QrCardHolder } from './QrCardHolders';
import { CTA_PRESETS, PRINT_SPECS } from './qrTokens';
import { downloadCardAsset, downloadQrPng, downloadQrSvg, openPrintReadyPdf } from './qrExport';

// Host Share Kit: the live QR + print card for the host's own booking page.
// QR style, card holder and format stay independent; every combination works.
const QR_OPTIONS = [
  { id: 'qr-01', label: 'Minimal' },
  { id: 'qr-02', label: 'Signature' },
  { id: 'qr-03', label: 'Periodic' },
];
const CARD_OPTIONS = [
  { id: 'bg-01', label: 'Minimal' },
  { id: 'bg-02', label: 'Brand' },
  { id: 'bg-03', label: 'Countertop' },
];
const FORMAT_OPTIONS = [
  { id: 'countertop', label: `Countertop ${PRINT_SPECS.countertop.trimMm.width}×${PRINT_SPECS.countertop.trimMm.height} mm` },
  { id: 'visiting', label: `Visiting card ${PRINT_SPECS.visiting.trimMm.width}×${PRINT_SPECS.visiting.trimMm.height} mm` },
];

function Pills({ label, options, value, onChange }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[12.5px] font-semibold text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`h-9 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
              value === o.id ? 'bg-maroon text-cream' : 'bg-cream text-ink hover:bg-pink-100'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function QrShareKit({ url, username, name, profession }) {
  const [qrStyle, setQrStyle] = useState('qr-02');
  const [holder, setHolder] = useState('bg-03');
  const [format, setFormat] = useState('countertop');
  const [ctaId, setCtaId] = useState('appointment');
  const [showNfc, setShowNfc] = useState(false);

  const config = useMemo(() => {
    const cta = CTA_PRESETS.find((c) => c.id === ctaId) || CTA_PRESETS[0];
    return {
      url,
      isPlaceholder: false,
      ctaHeadline: cta.headline,
      ctaAccent: cta.accent,
      ctaSupporting: cta.supporting,
      hostName: name || username || 'Your name',
      hostRole: profession || '',
      handle: url.replace(/^https?:\/\//, ''),
      elementCode: 'Mt',
      elementNumber: '09',
      showNfc,
    };
  }, [url, username, name, profession, ctaId, showNfc]);

  const btn = 'mt-btn mt-btn--secondary mt-btn--s gap-2';

  return (
    <div className="flex flex-col gap-5 py-1">
      <div className="mx-auto w-full max-w-[300px]">
        <QrCardHolder
          holderId={holder}
          format={format}
          config={config}
          qrSlot={<QrCode styleId={qrStyle} value={url} size={format === 'visiting' ? 120 : 200} />}
        />
      </div>

      <div className="flex flex-col gap-4">
        <Pills label="QR style" options={QR_OPTIONS} value={qrStyle} onChange={setQrStyle} />
        <Pills label="Card style" options={CARD_OPTIONS} value={holder} onChange={setHolder} />
        <Pills label="Format" options={FORMAT_OPTIONS} value={format} onChange={setFormat} />
        <Pills label="Call to action" options={CTA_PRESETS} value={ctaId} onChange={setCtaId} />
        <label className="mt-check">
          <input type="checkbox" checked={showNfc} onChange={(e) => setShowNfc(e.target.checked)} />
          <span className="mt-check__box" aria-hidden="true" />
          Show a tap-to-open (NFC) cue
        </label>
      </div>

      <div className="flex flex-col gap-2 border-t border-neutral-200 pt-4">
        <p className="m-0 text-[12.5px] font-semibold text-muted">QR only</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => downloadQrSvg(qrStyle, config)}><Download className="h-4 w-4" aria-hidden="true" />SVG</button>
          <button type="button" className={btn} onClick={() => downloadQrPng(qrStyle, config)}><Download className="h-4 w-4" aria-hidden="true" />PNG</button>
        </div>
        <p className="m-0 mt-2 text-[12.5px] font-semibold text-muted">Print card</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => downloadCardAsset(holder, qrStyle, config, format, 'png')}><Download className="h-4 w-4" aria-hidden="true" />PNG</button>
          <button type="button" className={btn} onClick={() => openPrintReadyPdf(holder, qrStyle, config, format)}><Printer className="h-4 w-4" aria-hidden="true" />Print-ready PDF</button>
        </div>
      </div>
    </div>
  );
}
