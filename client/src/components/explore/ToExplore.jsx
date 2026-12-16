import { Navigate, useLocation } from 'react-router-dom';

// Retired /find and /search. vercel.json redirects direct visits; this covers links
// clicked inside the app, which never reach the edge. The query is kept.
export default function ToExplore() {
  return <Navigate replace to={{ pathname: '/explore', search: useLocation().search }} />;
}
