// GET /vendor/badges for the shelf and the badge page.
// badges: undefined = loading, null = failed.
import { useCallback, useEffect, useState } from 'react';
import { getMyBadges } from '../../../services/api';
import { useRegisterRefresh } from '../../../components/dashboard/ui/refreshContext';

export default function useMyBadges() {
  const [state, setState] = useState({ badges: undefined, businessDomain: null });
  const load = useCallback(() => getMyBadges()
    .then(({ data }) => setState({
      badges: Array.isArray(data?.badges) ? data.badges : [],
      businessDomain: data?.business_domain || null,
    }))
    .catch(() => setState((s) => ({ ...s, badges: null }))), []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);
  return { ...state, reload: load };
}
