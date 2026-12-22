import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import DashboardAccount from './DashboardAccount';

// Account control on a host's public page and checkout: the shared menu, or a quiet
// "Sign in" pill for returning clients. No Meeticulous branding here; it is the host's site.
export default function PublicAccountMenu() {
  const { user } = useAuth();
  return user ? <DashboardAccount /> : <Link to="/login" className="hp-signin">Sign in</Link>;
}
