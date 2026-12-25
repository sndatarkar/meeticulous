// client/src/components/admin/ui/Table.jsx
// columns: [{ key, label, className?, render?(row) }]
// rows defaults to [] so an unexpected API shape degrades to the empty state
// instead of crashing the page into the route error boundary.
// footer sits inside the card, under the rows (usually <Pager />).
// rowClassName(row) is an optional per-row class hook (e.g. banned-row tint).
const Table = ({ columns, rows = [], rowKey, empty, onRowClick, rowClassName, footer }) => (
  <div className="adm-card rounded-md overflow-hidden">
    {rows.length === 0 && empty ? empty : (
      <div className="overflow-x-auto">
        <table className="adm-table w-full text-left">
          <thead>
            <tr>
              {columns.map(c => (
                <th key={c.key} className={`px-4 sm:px-5 py-3 text-[12px] font-semibold adm-t2 whitespace-nowrap ${c.className || ''}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                // Same action from the keyboard. Keys pressed on a button inside the row stay with that button.
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={onRowClick ? (e) => {
                  if (e.key === 'Enter' && e.target === e.currentTarget) onRowClick(row);
                } : undefined}
                className={`${onRowClick ? 'adm-row cursor-pointer' : ''} ${rowClassName ? rowClassName(row) : ''}`.trim() || undefined}>
                {columns.map(c => (
                  <td key={c.key} className={`px-4 sm:px-5 py-3.5 text-[13px] adm-t2 ${c.className || ''}`}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    {footer}
  </div>
);
export default Table;
