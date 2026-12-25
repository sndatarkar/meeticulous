import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect } from "react";
import { adminGetRazorpay, adminUpdateRazorpay, adminTestRazorpay } from "../../services/api";
import toast from "react-hot-toast";
import { PageHeader, Card, Btn, Badge } from "../../components/admin/ui";
import { FIELD, FormSkeleton, H2, LoadError, Switch } from './pageBits';
import { toastError } from '../../utils/toastError';

const AdminPaymentSettings = () => {
  const [cfg, setCfg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  // Secrets are write-only: blank means "leave unchanged".
  const [form, setForm] = useState({ key_id: "", key_secret: "", webhook_secret: "", enabled: false, mode: "test" });

  const load = () => {
    setLoading(true);
    adminGetRazorpay()
      .then((r) => {
        setCfg(r.data);
        setForm((f) => ({ ...f, key_id: r.data.key_id || "", enabled: !!r.data.enabled, mode: r.data.mode || "test", key_secret: "", webhook_secret: "" }));
      })
      .catch(() => toast.error("Failed to load Razorpay settings"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const save = async () => {
    setSaving(true);
    try {
      const payload = { key_id: form.key_id, enabled: form.enabled, mode: form.mode };
      if (form.key_secret.trim()) payload.key_secret = form.key_secret.trim();
      if (form.webhook_secret.trim()) payload.webhook_secret = form.webhook_secret.trim();
      const { data } = await adminUpdateRazorpay(payload);
      setCfg(data);
      setForm((f) => ({ ...f, key_secret: "", webhook_secret: "" }));
      toast.success("Razorpay settings saved");
    } catch (e) {
      toastError(e, "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      // Test the typed secret if present, else the stored one (server falls back).
      const payload = {};
      if (form.key_id.trim()) payload.key_id = form.key_id.trim();
      if (form.key_secret.trim()) payload.key_secret = form.key_secret.trim();
      const { data } = await adminTestRazorpay(payload);
      data.ok ? toast.success(data.message) : toast.error(data.message);
    } catch (e) {
      toastError(e, "Test failed — credentials rejected");
    } finally {
      setTesting(false);
    }
  };

  const copyWebhook = () => {
    if (cfg?.webhook_url) {
      navigator.clipboard?.writeText(cfg.webhook_url);
      toast.success("Webhook URL copied");
    }
  };

  const reconciler = cfg?.reconciler;

  return (
    <div>
      <PageHeader title="Payment — Razorpay" subtitle="Enter your Razorpay API credentials here. Stored encrypted; used for all bookings, products, and subscription billing."
        actions={cfg && <Badge tone={cfg.enabled ? "ok" : "warn"}>{cfg.enabled ? `On · ${cfg.mode === "live" ? "live" : "test"} mode` : "Off"}</Badge>} />

      {loading ? <FormSkeleton rows={5} /> : !cfg ? (
        // No form without the saved values: saving a blank one would switch payments off.
        <LoadError onRetry={load}>Could not load the Razorpay settings.</LoadError>
      ) : (
      <div className="grid items-start gap-5 lg:grid-cols-12">
      <Card className={`space-y-5 ${reconciler ? "lg:col-span-8" : "lg:col-span-12"}`}>
        {/* Enabled */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold adm-t1">Razorpay enabled</p>
            <p className="text-xs adm-t3">When off, payment flows are disabled platform-wide.</p>
          </div>
          <Switch label="Razorpay enabled" on={!!form.enabled} onChange={(enabled) => setForm((f) => ({ ...f, enabled }))} />
        </div>

        {/* Mode */}
        <div>
          <label className="block text-[13px] font-semibold adm-t1 mb-1">Mode</label>
          <MeetDropdown className="w-40" ariaLabel="Mode" value={form.mode} onChange={(v) => setForm((f) => ({ ...f, mode: v }))}
            options={[{ value: 'test', label: 'Test' }, { value: 'live', label: 'Live' }]} />
          <p className="text-xs adm-t3 mt-1">Informational label — use matching test/live keys below.</p>
        </div>

        {/* Key ID */}
        <div>
          <label htmlFor="rzp-key" className="block text-[13px] font-semibold adm-t1 mb-1">Key ID</label>
          <input id="rzp-key" className={`${FIELD} font-mono`} placeholder="rzp_test_xxxxxxxx or rzp_live_xxxxxxxx"
            value={form.key_id} onChange={(e) => setForm((f) => ({ ...f, key_id: e.target.value }))} />
        </div>

        {/* Key Secret */}
        <div>
          <label htmlFor="rzp-secret" className="block text-[13px] font-semibold adm-t1 mb-1">Key Secret</label>
          <input id="rzp-secret" type="password" className={`${FIELD} font-mono`} autoComplete="new-password"
            placeholder={cfg?.key_secret_set ? `Saved (${cfg.key_secret_hint}) — leave blank to keep` : "Enter key secret"}
            value={form.key_secret} onChange={(e) => setForm((f) => ({ ...f, key_secret: e.target.value }))} />
          <p className="text-xs adm-t3 mt-1">Stored encrypted. Leave blank to keep the existing secret.</p>
        </div>

        {/* Webhook Secret */}
        <div>
          <label htmlFor="rzp-webhook" className="block text-[13px] font-semibold adm-t1 mb-1">Webhook Secret</label>
          <input id="rzp-webhook" type="password" className={`${FIELD} font-mono`} autoComplete="new-password"
            placeholder={cfg?.webhook_secret_set ? "Saved — leave blank to keep" : "Enter webhook secret"}
            value={form.webhook_secret} onChange={(e) => setForm((f) => ({ ...f, webhook_secret: e.target.value }))} />
        </div>

        {/* Webhook URL (read-only, for the Razorpay dashboard) */}
        <div className="border-t adm-border pt-4">
          <label className="block text-[13px] font-semibold adm-t1 mb-1">Webhook URL</label>
          <div className="flex gap-2">
            <input aria-label="Webhook URL" className={`${FIELD} font-mono`} readOnly value={cfg?.webhook_url || ""} />
            <Btn variant="outline" size="sm" icon="copy" onClick={copyWebhook} className="whitespace-nowrap">Copy</Btn>
          </div>
          <p className="text-xs adm-t3 mt-1">
            In the Razorpay dashboard, add this as a webhook and enable events:
            <span className="break-words font-mono"> payment.captured, payment.failed, subscription.activated, subscription.charged, subscription.halted, subscription.cancelled</span>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-t adm-border pt-5">
          <Btn variant="outline" onClick={test} disabled={testing}>
            {testing ? "Testing…" : "Test connection"}
          </Btn>
          <Btn onClick={save} disabled={saving} className="flex-1">
            {saving ? "Saving…" : "Save Razorpay Settings"}
          </Btn>
        </div>
      </Card>

      {/* Subscription reconciler — read-only health, surfaces orphan cleanup */}
      {reconciler && (
        <Card className="lg:col-span-4">
          <h2 className={H2}>Subscription reconciler</h2>
          <p className="mb-3 mt-1 text-xs leading-5 adm-t3">
            Heals pending subscriptions whose activation webhook was missed, and releases orphaned
            mandates — ones that never authorized or pointed at a rotated key — so the vendor can retry.
          </p>
          <dl className="text-[13px] adm-t2">
            <div className="flex justify-between gap-3 border-b adm-border py-2.5">
              <dt className="adm-t3">Orphans released (total)</dt>
              <dd className="font-semibold tabular-nums adm-t1">{reconciler.released_total ?? 0}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b adm-border py-2.5">
              <dt className="adm-t3">Released last run</dt>
              <dd className="font-semibold tabular-nums adm-t1">{reconciler.last_released ?? 0}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b adm-border py-2.5">
              <dt className="adm-t3">Pending healed (total)</dt>
              <dd className="font-semibold tabular-nums adm-t1">{reconciler.healed_total ?? 0}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b adm-border py-2.5">
              <dt className="adm-t3">Last run</dt>
              <dd>{reconciler.last_run_at ? new Date(reconciler.last_run_at).toLocaleString() : "—"}</dd>
            </div>
          </dl>
        </Card>
      )}
      </div>
      )}
    </div>
  );
};

export default AdminPaymentSettings;
