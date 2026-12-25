import { useState } from 'react';
import { PageHeader } from '../../components/admin/ui';
import ReportsTab from './community/ReportsTab';
import ContentTab from './community/ContentTab';
import MembersTab from './community/MembersTab';
import SpacesTab from './community/SpacesTab';
import TithiTab from './community/TithiTab';

const TABS = [
  { key: 'reports', label: 'Reports', Panel: ReportsTab },
  { key: 'content', label: 'Content', Panel: ContentTab },
  { key: 'members', label: 'Members', Panel: MembersTab },
  { key: 'spaces',  label: 'Spaces',  Panel: SpacesTab },
  { key: 'tithi',   label: 'Tithi',   Panel: TithiTab },
];

// Community moderation (spec 9.1/18). community.view = read-only; community.moderate = actions
// (each tab hides its buttons without it; the server enforces the same permission).
export default function AdminCommunity() {
  const [tab, setTab] = useState('reports');
  const { Panel } = TABS.find((t) => t.key === tab);
  return (
    <div className="space-y-5">
      <PageHeader title="Community" subtitle="Reports, content, members and spaces"
        actions={(
          <div role="tablist" aria-label="Community sections" className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-sm border adm-border bg-[var(--adm-hover)] p-0.5">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={`whitespace-nowrap rounded-xs px-3 py-1.5 text-[12px] font-medium transition-colors adm-focus sm:!min-h-0 ${tab === t.key ? 'adm-card font-semibold adm-t1' : 'border border-transparent adm-t2'}`}>
                {t.label}
              </button>
            ))}
          </div>
        )} />
      <div role="tabpanel"><Panel /></div>
    </div>
  );
}
