import { Btn } from '../../../components/admin/ui';

// One quiet empty state for the sales pages: a title, one line of help and a next step.
export const Empty = ({ title, hint, children }) => (
  <div className="px-6 py-12 text-center">
    <p className="mb-1 text-sm font-semibold adm-t1">{title}</p>
    <p className="mx-auto max-w-md text-[13px] adm-t3">{hint}</p>
    {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
);

// Leads: nothing yet, or nothing matches the filters.
export default function EmptyState({ filtered, onAdd, onImport, onClear }) {
  if (filtered) {
    return (
      <Empty title="No leads match these filters" hint="Try widening the filters or clearing them.">
        <Btn variant="outline" size="sm" onClick={onClear}>Clear filters</Btn>
      </Empty>
    );
  }
  return (
    <Empty title="No leads yet" hint="Your future customers are out there somewhere. Add one, or import your list to get started.">
      <Btn size="sm" icon="plus" onClick={onAdd}>Add your first lead</Btn>
      <Btn variant="outline" size="sm" icon="upload" onClick={onImport}>Import leads</Btn>
    </Empty>
  );
}
