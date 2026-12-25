import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminTickets = () => (
  <div>
    <PageHeader title="Support Tickets" subtitle="Respond to user support requests" />
    <AdminEmptyState icon={IC.msgSq} iconBg="bg-teal-50" iconColor="text-teal-600"
      title="Support Tickets" description="User-submitted support tickets will appear here. Assign, respond, escalate, and close tickets. Integrate with email for thread-based replies." />
  </div>
);
export default AdminTickets;
