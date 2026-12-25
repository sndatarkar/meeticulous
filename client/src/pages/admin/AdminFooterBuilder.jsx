import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminFooterBuilder = () => (
  <div>
    <PageHeader title="Footer Builder" subtitle="Manage footer columns and links" />
    <AdminEmptyState icon={IC.layout2} iconBg="bg-gray-100" iconColor="text-gray-500"
      title="Footer Builder" description="Configure footer columns, social links, legal pages, and copyright text. Supports multi-column layouts and custom HTML blocks." />
  </div>
);
export default AdminFooterBuilder;
