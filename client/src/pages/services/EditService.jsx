import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { svcGetById } from '../../services/api';
import ServiceForm from './ServiceForm';
import ErrorPage from '../ErrorPage';
import { SlotPulse } from '../../components/loaders/MeeticulousLoader';
import { privateErrorCode } from '../../utils/fetchError';
import { ErrorState } from '../../components/dashboard/ui';

export default function EditService() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null); // null | 403 | 404 | 'error'

  const load = () => {
    setLoading(true);
    setError(null);
    svcGetById(id)
      .then(r => setService(r.data))
      .catch((e) => setError(privateErrorCode(e) || 'error'))
      .finally(() => setLoading(false));
  };
  useEffect(load, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="py-16 flex justify-center"><SlotPulse size={44} label="Loading service" /></div>;
  if (error === 403 || error === 404) return <ErrorPage code={error} />;
  if (error)   return (
    <div className="rounded-xl bg-white">
      <ErrorState title="We couldn't load this service." message="It's safe. This is a problem showing it. Try again." onRetry={load} />
    </div>
  );

  return <ServiceForm initialData={service} serviceId={id} />;
}
