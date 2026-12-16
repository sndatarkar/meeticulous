const BILLING_ADDRESS_FIELDS = [
  { key: "line1", label: "Address line 1", placeholder: "House number and street", maxLength: 80, autoComplete: "address-line1" },
  { key: "line2", label: "Address line 2", placeholder: "Apartment, building, or landmark", maxLength: 70, autoComplete: "address-line2" },
  { key: "city", label: "Town or city", placeholder: "Enter city", maxLength: 45, autoComplete: "address-level2" },
  { key: "country", label: "Country", placeholder: "Enter country", maxLength: 40, autoComplete: "country-name" },
  { key: "postalCode", label: "Postal code", placeholder: "Enter postal code", maxLength: 12, autoComplete: "postal-code" },
];

export const billingAddressText = address =>
  BILLING_ADDRESS_FIELDS.map(({ key }) => address[key]?.trim()).filter(Boolean).join(", ");

export default function GstInvoiceDetails({
  prefix, showGstDetails, setShowGstDetails, gstin, setGstin, buyerAddress, setBuyerAddress,
  error, accent = "var(--profile-accent)", ink = "var(--product-accent-ink)",
}) {
  return (
    <div style={{ "--gst-accent": accent, "--gst-ink": ink }} className="rounded-xl border border-maroon-100 p-3 sm:p-4">
      <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium">
        Add GST invoice details
        <span className="relative inline-flex shrink-0">
          <input
            type="checkbox"
            role="switch"
            checked={showGstDetails}
            onChange={(e) => setShowGstDetails(e.target.checked)}
            aria-controls={`${prefix}-gst-details`}
            className="peer sr-only"
          />
          <span aria-hidden="true" className="h-6 w-11 rounded-full bg-neutral-300 transition-colors peer-checked:bg-[var(--gst-accent)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[color:var(--gst-ink)] motion-reduce:transition-none" />
          <span aria-hidden="true" className="pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5 motion-reduce:transition-none" />
        </span>
      </label>
      <div id={`${prefix}-gst-details`} hidden={!showGstDetails}>
        {showGstDetails && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${prefix}-gstin`} className="mb-1 block text-sm font-medium">GSTIN</label>
              <input
                type="text"
                id={`${prefix}-gstin`}
                autoComplete="off"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                maxLength={15}
                aria-invalid={!!error}
                placeholder="Enter GSTIN"
                className="fb-input"
              />
              {error && <p role="alert" className="mt-1 text-xs text-error-fg">{error}</p>}
            </div>
            <fieldset className="grid min-w-0 gap-3 sm:col-span-2 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-medium">
                Billing address <span className="font-normal text-muted">(optional)</span>
              </legend>
              {BILLING_ADDRESS_FIELDS.map(({ key, label, placeholder, maxLength, autoComplete }) => (
                <div key={key} className={key === "postalCode" ? "min-w-0 sm:col-span-2" : "min-w-0"}>
                  <label htmlFor={`${prefix}-gst-address-${key}`} className="mb-1 block text-sm font-medium">{label}</label>
                  <input
                    type="text"
                    id={`${prefix}-gst-address-${key}`}
                    autoComplete={`billing ${autoComplete}`}
                    maxLength={maxLength}
                    value={buyerAddress[key] || ""}
                    onChange={(e) => setBuyerAddress({ ...buyerAddress, [key]: e.target.value })}
                    placeholder={placeholder}
                    className="fb-input"
                  />
                </div>
              ))}
            </fieldset>
          </div>
        )}
      </div>
    </div>
  );
}
