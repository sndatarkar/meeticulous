import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminFAQ = () => (
  <div>
    <PageHeader title="FAQ" subtitle="Frequently asked questions management" />
    <AdminEmptyState icon={IC.help} iconBg="bg-cyan-50" iconColor="text-cyan-600"
      title="FAQ Manager" description="Create and organise FAQs that appear on your platform's help pages. Group by category, drag to reorder, publish/unpublish." ctaLabel="Add FAQ" ctaOnClick={() => {}} />
  </div>
);
export default AdminFAQ;
