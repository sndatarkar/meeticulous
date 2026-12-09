import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * /support — kept as a real route (the AiSensy link + community composer point
 * here, and without it the /:profileSlug catch-all would say "Creator not found").
 * It used to be a "Coming soon" dead end; now it forwards to where help lives:
 * a logged-in host's Help chat, everyone else the public Help hub.
 */
const Support = () => {
  const { user, loading } = useAuth();
  if (loading) return null; // session restores in an effect; deciding now sends hosts to /help
  return <Navigate replace to={user?.is_host ? '/dashboard/chat' : '/help'} />;
};

export default Support;
