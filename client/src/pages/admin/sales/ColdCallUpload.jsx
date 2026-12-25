import { useState } from 'react';
import toast from 'react-hot-toast';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { Card, Btn } from '../../../components/admin/ui';
import { crmColdCallImport } from '../../../services/api';
import { parseCsv } from '../../../utils/parseCsv';
import { FIELD_OPTIONS, guessFields, mapRows } from './coldCallUtils';
import MeetDropdown from '../../../components/ui/MeetDropdown';

export default function ColdCallUpload({ lists, onClose, onImported }) {
  const [grid, setGrid] = useState(null);
  const [fields, setFields] = useState([]);
  const [target, setTarget] = useState('new');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async (file) => {
    if (!file) return;
    const g = parseCsv(await file.text()).filter((r) => r.some((c) => String(c).trim()));
    if (g.length < 2) { toast.error('That file has no rows'); return; }
    setGrid(g);
    setFields(guessFields(g[0]));
    setName(file.name.replace(/\.[^.]+$/, ''));
  };

  const rows = grid ? mapRows(grid, fields) : [];
  const hasPhone = fields.includes('phone');

  const commit = async () => {
    if (!rows.length) return;
    if (target === 'new' && !name.trim()) { toast.error('Name the list'); return; }
    setBusy(true);
    try {
      const { data } = await crmColdCallImport(rows, target === 'new' ? null : target, name.trim());
      toast.success(`Imported: ${data.created} new, ${data.merged} already known, ${data.skipped} skipped`);
      onImported(data.listId);
    } catch (e) { toast.error(e.response?.data?.message || 'Import failed'); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-label="Upload calling list">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="!mb-0 text-lg font-bold adm-t1">Upload calling list</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus"><Ic d={IC.x} size={16} /></button>
        </div>
        <input type="file" aria-label="CSV file" className="text-[13px] adm-t2" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} />
        {grid && (
          <>
            <div className="text-[13px] adm-t2">Match each column to a field. Rows without a phone number are skipped.</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {grid[0].map((h, i) => (
                <label key={i} className="flex items-center gap-2 text-[13px]">
                  <span className="w-32 truncate adm-t2" title={h}>{h}</span>
                  <MeetDropdown size="sm" value={fields[i] || ''} onChange={(v) => setFields((f) => f.map((x, j) => (j === i ? v || null : x)))} placeholder="Ignore" ariaLabel={`Map column ${h}`} options={FIELD_OPTIONS.filter(Boolean).map((o) => ({ value: o, label: o }))} />
                </label>
              ))}
            </div>
            {!hasPhone && <div className="text-[13px] text-[color:var(--adm-danger)]">Pick which column is the phone number.</div>}
            <div className="text-[13px] adm-t2">{rows.length} of {grid.length - 1} rows ready.</div>
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="adm-t3">Into:</span>
              <MeetDropdown size="sm" value={target} onChange={setTarget} ariaLabel="Import into list" options={[{ value: 'new', label: 'New list…' }, ...lists.map((l) => ({ value: String(l.id), label: l.name }))]} />
              {target === 'new' && <input className="fb-input text-sm w-64" value={name} onChange={(e) => setName(e.target.value)} placeholder="List name" />}
            </div>
            <div className="flex justify-end"><Btn icon="upload" onClick={commit} disabled={busy || !rows.length}>{busy ? 'Importing…' : `Import ${rows.length} rows`}</Btn></div>
          </>
        )}
      </Card>
    </div>
  );
}
