import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminPages = () => (
  <div>
    <PageHeader title="Pages" subtitle="Manage static content pages" />
    <AdminEmptyState icon={IC.file} iconBg="bg-blue-50" iconColor="text-blue-500"
      title="Page Builder" description="Create and manage static pages like About, Privacy Policy, Terms & Conditions. Pages support rich text and custom slugs." ctaLabel="Create Page" ctaOnClick={() => {}} />
  </div>
);
export default AdminPages;
