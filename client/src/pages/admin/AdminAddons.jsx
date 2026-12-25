import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminAddons = () => (
  <div>
    <PageHeader title="Addons" subtitle="Platform add-on features and integrations" />
    <AdminEmptyState icon={IC.package} iconBg="bg-pink-50" iconColor="text-pink-500"
      title="Addons" description="Manage optional platform add-ons that providers can purchase or enable — extra booking slots, custom branding, priority listing, and more." />
  </div>
);
export default AdminAddons;
