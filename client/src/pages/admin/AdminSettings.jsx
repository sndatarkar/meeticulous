import { useState, useEffect, useCallback } from "react";
import { adminGetSettings, adminUpdateSettings } from "../../services/api";
import toast from "react-hot-toast";
import { PageHeader, Card, Btn, Badge } from "../../components/admin/ui";
import Ic from "../../components/admin/Ic";
import { IC } from "../../components/admin/icons";
import { FIELD, FormSkeleton, H2, LoadError, Switch } from "./pageBits";

const FEE_DEFAULT = 10;
const LABEL = "mb-2 block text-[13px] font-semibold adm-t1";

const AdminSettings = () => {
  const [settings, setSettings] = useState({});
  const [saved, setSaved] = useState(null); // what the server holds; null until it has loaded
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    adminGetSettings()
      .then((r) => { setSettings(r.data); setSaved(r.data); })
      .catch(() => setSaved(null))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminUpdateSettings(settings);
      setSaved(settings);
      toast.success("Settings saved");
    } catch {
      toast.error("Failed");
    } finally {
      setSaving(false);
    }
  };

  const fee = Number(settings.platform_fee ?? FEE_DEFAULT);
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);
  const live = !saved?.maintenance_mode;

  return (
    <div>
      <PageHeader title="Platform Settings" subtitle="Global configuration for Meeticulous."
        actions={saved && <Badge tone={live ? "ok" : "warn"}><Ic d={live ? IC.checkCircle : IC.alert} size={12} /> {live ? "Platform live" : "Maintenance mode"}</Badge>} />

      {loading ? (
        <div className="grid items-start gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8"><FormSkeleton /></div>
          <div className="lg:col-span-4"><FormSkeleton rows={1} /></div>
        </div>
      ) : !saved ? (
        // No form without the saved values: saving a blank one would overwrite them.
        <LoadError onRetry={load}>Could not load the settings.</LoadError>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <div>
              <label htmlFor="platform-name" className={LABEL}>Platform Name</label>
              <input
                id="platform-name"
                type="text"
                className={FIELD}
                value={settings.platform_name || ""}
                onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })}
              />
            </div>

            <div className="mt-5 border-t adm-border pt-5">
              <label htmlFor="platform-fee" className={LABEL}>Platform fee (₹, inclusive of GST)</label>
              <input
                id="platform-fee"
                type="number"
                min="0"
                max="100"
                className={`${FIELD} max-w-xs`}
                value={fee}
                onChange={(e) => setSettings({ ...settings, platform_fee: parseFloat(e.target.value) || 0 })}
              />
              <p className="mt-2 text-xs leading-5 adm-t3">
                The guest pays exactly this on each paid appointment. GST is backed out of it, not added on top (₹10 = ₹8.47 + ₹1.53 GST). Products, courses and memberships carry no fee. Default: ₹10. Set 0 for no fee.
              </p>
            </div>

            <div className="mt-5 border-t adm-border pt-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[13px] font-semibold adm-t1">Maintenance Mode</p>
                  <p className="text-xs adm-t3">When enabled, only superadmins can access the platform.</p>
                </div>
                <Switch label="Maintenance Mode" on={!!settings.maintenance_mode} onChange={(on) => setSettings({ ...settings, maintenance_mode: on })} />
              </div>
              {settings.maintenance_mode && (
                <p className="mt-4 flex items-start gap-2 rounded-sm bg-[var(--adm-warn-bg)] px-3 py-2.5 text-[13px] text-[var(--adm-warn)]">
                  <Ic d={IC.alert} size={15} className="mt-0.5 shrink-0" />
                  {live ? "Guests and hosts will lose access when you save this." : "Guests and hosts have no access until you turn this off and save."}
                </p>
              )}
            </div>

            <div className="mt-5 border-t adm-border pt-5">
              <Btn icon="check" onClick={handleSave} disabled={saving} className="w-full">
                {saving ? "Saving..." : "Save Settings"}
              </Btn>
              <div className="mt-3 flex min-h-6 items-center justify-between gap-3 text-xs adm-t3">
                <span>{dirty ? "You have unsaved changes." : "All changes are saved."}</span>
                {dirty && <button type="button" onClick={() => setSettings(saved)} className="adm-focus rounded-sm font-semibold text-maroon hover:underline sm:!min-h-0">Undo changes</button>}
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-4">
            <div className="flex items-center gap-3">
              <span className="adm-badge-info flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-sm"><Ic d={IC.rupee} size={16} /></span>
              <div>
                <h2 className={H2}>Fee breakdown</h2>
                <p className="text-xs adm-t3">Per paid appointment</p>
              </div>
            </div>
            {/* The split is worked out on the server for each booking. Only the ₹10 example is stated here. */}
            <dl className="mt-3 text-[13px]">
              {[["Guest pays", `₹${fee}`], ...(fee === FEE_DEFAULT ? [["Base platform fee", "₹8.47"], ["GST included (18%)", "₹1.53"]] : [])].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 border-b adm-border py-2.5"><dt className="adm-t2">{k}</dt><dd className="font-semibold tabular-nums adm-t1">{v}</dd></div>
              ))}
            </dl>
            <p className="mt-3 text-xs leading-5 adm-t3">
              {fee === 0 ? "No platform fee will be charged on paid appointments."
                : fee === FEE_DEFAULT ? "Products, courses and memberships carry no fee."
                  : "GST is inside this amount. The exact split is worked out on each booking. Products, courses and memberships carry no fee."}
            </p>
          </Card>
        </div>
      )}
    </div>
  );
};

export default AdminSettings;
