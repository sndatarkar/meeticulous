// client/src/components/admin/ui/PageHeader.jsx
// Standard admin page header — kills per-page title drift (text-xl vs text-2xl).
// Actions wrap under the title on a phone instead of pushing the page sideways.
const PageHeader = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-6">
    <div className="min-w-0">
      <h1 className="!mb-0 text-[26px] leading-[32px] sm:text-[28px] sm:leading-[34px] adm-t1">{title}</h1>
      {subtitle && <p className="text-sm adm-t2 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 max-w-full">{actions}</div>}
  </div>
);
export default PageHeader;
