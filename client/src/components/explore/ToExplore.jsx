import { Navigate, useLocation } from 'react-router-dom';

// Retired /find and /search, and the short links (/courses, /hosts…). vercel.json redirects direct visits; this covers links
// clicked inside the app, which never reach the edge. The query is kept.
export default function ToExplore({ type }) {
  return <Navigate replace to={{ pathname: type ? `/explore/${type}` : '/explore', search: useLocation().search }} />;
}
