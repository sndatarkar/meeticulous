import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminNewsletter = () => (
  <div>
    <PageHeader title="Newsletter" subtitle="Broadcast emails to your subscriber list" />
    <AdminEmptyState icon={IC.mail} iconBg="bg-orange-50" iconColor="text-orange-500"
      title="Newsletter" description="Compose and send newsletters to all subscribers. Build campaigns, manage subscriber lists, and track open rates." ctaLabel="Compose Newsletter" ctaOnClick={() => {}} />
  </div>
);
export default AdminNewsletter;
