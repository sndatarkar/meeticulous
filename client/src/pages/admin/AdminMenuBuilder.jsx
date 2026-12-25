import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminMenuBuilder = () => (
  <div>
    <PageHeader title="Menu Builder" subtitle="Configure navigation menus" />
    <AdminEmptyState icon={IC.menu3} iconBg="bg-indigo-50" iconColor="text-indigo-600"
      title="Menu Builder" description="Drag-and-drop builder for the site's header and footer navigation. Add links, dropdowns, and custom labels without writing code." />
  </div>
);
export default AdminMenuBuilder;
