import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminTransactions = () => (
  <div>
    <PageHeader title="Transactions" subtitle="Full platform transaction ledger" />
    <AdminEmptyState icon={IC.dollar} iconBg="bg-emerald-50" iconColor="text-emerald-600"
      title="Transaction Ledger" description="Every payment, refund, and platform fee will be recorded here in a searchable, filterable table. Connect Razorpay webhooks to auto-populate." />
  </div>
);
export default AdminTransactions;
