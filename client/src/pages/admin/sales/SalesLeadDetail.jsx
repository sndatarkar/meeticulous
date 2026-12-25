import { useParams, Link } from 'react-router-dom';
import LeadPanel from './LeadPanel';

// Deep-link / full-page view. The same LeadPanel also renders inside the
// right-side drawer on the Leads list.
export default function SalesLeadDetail() {
  const { id } = useParams();
  return (
    <div>
      <Link to="/admin/sales/leads" className="text-[13px] text-maroon font-semibold hover:underline">All leads</Link>
      <div className="mt-3"><LeadPanel leadId={id} /></div>
    </div>
  );
}
