import { Link } from 'react-router-dom';
import { User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import DashboardAccount from './DashboardAccount';
import '../../styles/hostHeader.css';

// Account control on a host's public page and checkout: the shared menu, or a quiet
// user icon to the guest login for returning clients. No Meeticulous branding here; it is the host's site.
export default function PublicAccountMenu() {
  const { user } = useAuth();
  return user ? <DashboardAccount /> : (
    <Link to="/login" className="hp-signin" aria-label="Sign in" title="Sign in"><User size={20} strokeWidth={2} aria-hidden="true" /></Link>
  );
}
