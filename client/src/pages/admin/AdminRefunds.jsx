import { Link } from 'react-router-dom';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
const AdminRefunds = () => (
  <div>
    <PageHeader title="Refunds" subtitle="Refunds execute directly on paid bookings and reverse held transfers automatically" />
    <AdminEmptyState icon={IC.refresh}
      title="Refunds Are Issued From Bookings"
      description="Open a paid booking in Admin Bookings to trigger a tiered policy refund or full refund with automatic Route transfer reversal and REFUND ledger entry, or inspect Razorpay chargebacks under Disputes.">
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Link to="/admin/bookings" className="rounded bg-maroon px-4 py-2.5 text-sm font-semibold !text-white transition-colors hover:bg-maroon-700">Open Admin Bookings</Link>
        <Link to="/admin/support/disputes" className="adm-card adm-hoverable rounded px-4 py-2.5 text-sm font-semibold !text-[var(--adm-text-1)] transition-colors">Open Disputes Queue</Link>
      </div>
    </AdminEmptyState>
  </div>
);
export default AdminRefunds;
