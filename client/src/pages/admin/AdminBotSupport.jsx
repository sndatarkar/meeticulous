// client/src/pages/admin/AdminBotSupport.jsx
// Bolt support console — shell. Each section is its own routed page
// (/admin/support/bolt/:page); the tabs sit beside the title. Default page = stats.
import { useParams } from 'react-router-dom';
import { PageHeader, Tabs } from '../../components/admin/ui';
import StatsPage from './bolt/StatsPage';
import NeedsAnswerPage from './bolt/NeedsAnswerPage';
import FaqsPage from './bolt/FaqsPage';
import AutoSavedPage from './bolt/AutoSavedPage';
import EscalationsPage from './bolt/EscalationsPage';
import HoursPage from './bolt/HoursPage';

const PAGES = [
  ['stats', 'Stats', StatsPage],
  ['needs-answer', 'Needs Answer', NeedsAnswerPage],
  ['faqs', 'FAQs', FaqsPage],
  ['auto-saved', 'Auto-saved', AutoSavedPage],
  ['escalations', 'Escalations', EscalationsPage],
  ['hours', 'Hours & holidays', HoursPage],
];

export default function AdminBotSupport() {
  const { page } = useParams();
  const [active, , Current] = PAGES.find(([id]) => id === page) || PAGES[0];

  return (
    <div className="space-y-5">
      <PageHeader title="Tithi Support" subtitle="Review what Tithi couldn't answer, and turn gaps into instant FAQ answers."
        actions={<Tabs label="Tithi support sections" options={PAGES.map(([id, label]) => [id, label])} value={active} to={(id) => `/admin/support/bolt/${id}`} />} />
      <Current />
    </div>
  );
}
