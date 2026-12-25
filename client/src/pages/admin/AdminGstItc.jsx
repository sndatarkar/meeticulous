// AdminGstItc.jsx — /admin/gst/itc — honest empty state.
// The platform captures NO input/purchase GST, so ITC has no data source. This
// page says so plainly rather than showing fabricated numbers.
import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { PageHeader, Card, StatRow } from '../../components/admin/ui';
import { adminGstItc } from '../../services/api';
import { inr, GstTabs } from './gstShared';
import { H2, LoadError } from './pageBits';

const TILES = [
  ['available', 'ITC Available'], ['claimed', 'ITC Claimed'], ['pending', 'ITC Pending'],
  ['rejected', 'ITC Rejected'], ['reversed', 'ITC Reversed'], ['atRisk', 'ITC at Risk'],
];

export default function AdminGstItc() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await adminGstItc();
        setData(res.data);
      } catch (e) {
        toast.error(e.response?.data?.message || 'Failed to load ITC');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader title="Input Tax Credit" subtitle="ITC on the platform's own purchases" />
      <GstTabs />

      {!loading && !data && <LoadError>Could not load the ITC figures. Reload the page to try again.</LoadError>}
      {data && (
        <Card>
          <h2 className={H2}>No ITC data</h2>
          <p className="mt-1 text-[13px] adm-t2">{data.reason || 'No input-GST / purchase data is captured in the platform.'}</p>
          <p className="mt-2 text-[12px] adm-t3">When an input-GST source (vendor bills / expense GST) is added, this page will populate automatically — the numbers below stay 0 until then.</p>
        </Card>
      )}

      <StatRow loading={loading} className="!mb-0 lg:!grid-cols-3" cards={TILES.map(([key, label]) => ({ label, value: data ? inr(data.summary?.[key] || 0) : '—' }))} />
    </div>
  );
}
