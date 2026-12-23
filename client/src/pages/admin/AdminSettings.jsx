import { useState, useEffect } from "react";
import { adminGetSettings, adminUpdateSettings } from "../../services/api";
import toast from "react-hot-toast";
import { PageHeader, Card, Btn } from "../../components/admin/ui";
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

const AdminSettings = () => {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminGetSettings()
      .then((r) => setSettings(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminUpdateSettings(settings);
      toast.success("Settings saved");
    } catch {
      toast.error("Failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return <SkeletonRows />;

  return (
    <div className="max-w-2xl">
      <PageHeader title="Platform Settings" subtitle="Global configuration for Meeticulous." />

      <Card className="space-y-5">
        <div>
          <label className="block text-sm font-medium adm-t1 mb-1">
            Platform Name
          </label>
          <input
            type="text"
            className="fb-input adm-t1"
            value={settings.platform_name || ""}
            onChange={(e) =>
              setSettings({ ...settings, platform_name: e.target.value })
            }
          />
        </div>

        <div>
          <label className="block text-sm font-medium adm-t1 mb-1">
            Platform fee (₹, inclusive of GST)
          </label>
          <input
            type="number"
            min="0"
            max="100"
            className="fb-input adm-t1"
            value={settings.platform_fee ?? 10}
            onChange={(e) =>
              setSettings({
                ...settings,
                platform_fee: parseFloat(e.target.value) || 0,
              })
            }
          />
          <p className="text-xs adm-t3 mt-1">
            The guest pays exactly this on each paid appointment. GST is backed out of it, not added on top (₹10 = ₹8.47 + ₹1.53 GST). Products, courses and memberships carry no fee. Default: ₹10. Set 0 for no fee.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 py-3 border-t adm-border">
          <div>
            <p className="text-sm font-medium adm-t1">Maintenance Mode</p>
            <p className="text-xs adm-t3">
              When enabled, only superadmins can access the platform.
            </p>
          </div>
          <button
            onClick={() =>
              setSettings({
                ...settings,
                maintenance_mode: !settings.maintenance_mode,
              })
            }
            role="switch"
            aria-checked={!!settings.maintenance_mode}
            aria-label="Maintenance Mode"
            className={`relative w-12 !min-h-6 flex-shrink-0 rounded-full transition-colors ${settings.maintenance_mode ? "bg-red-600" : "bg-[var(--adm-text-3)]"}`}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-transform ${settings.maintenance_mode ? "left-[26px]" : "left-0.5"}`}
            />
          </button>
        </div>

        <Btn onClick={handleSave} disabled={saving} className="w-full">
          {saving ? "Saving..." : "Save Settings"}
        </Btn>
      </Card>
    </div>
  );
};

export default AdminSettings;
