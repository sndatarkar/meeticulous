// /for/:profession: every profession page without its own route in App.jsx.
// ProfessionLandingV2 draws it from professionLandingV2Data.js. New slugs must also be
// added to scripts/prerender.mjs so scrapers see the baked HTML.

import { useParams } from 'react-router-dom';
import ErrorPage from '../ErrorPage';
import ProfessionLandingV2 from './ProfessionLandingV2';
import { getV2Landing } from './professionLandingV2Data';

export default function ProfessionLanding() {
  const { profession } = useParams();
  // Unknown profession → branded 404 (noindex/nofollow via ErrorLayout). A redirect
  // to home was friendlier but is a Google "soft 404" pattern (redirecting a dead URL
  // to an unrelated page), which is exactly what we're clearing from Search Console.
  return getV2Landing(profession) ? <ProfessionLandingV2 /> : <ErrorPage code={404} />;
}
