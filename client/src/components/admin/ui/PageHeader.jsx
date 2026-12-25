// client/src/components/admin/ui/PageHeader.jsx
// Standard admin page header — kills per-page title drift (text-xl vs text-2xl).
// Actions wrap under the title on a phone instead of pushing the page sideways.
const PageHeader = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-5">
    <div className="min-w-0">
      <h1 className="!mb-0 text-[24px] leading-[30px] sm:text-[26px] sm:leading-[32px] adm-t1">{title}</h1>
      {subtitle && <p className="mt-0.5 text-[13px] adm-t2">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 max-w-full">{actions}</div>}
  </div>
);
export default PageHeader;
