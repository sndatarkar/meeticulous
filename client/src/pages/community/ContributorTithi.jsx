import TeamProfile from '../../components/community/TeamProfile';
import { TITHI } from './teamProfiles';

// Tithi's public profile: one page at two addresses, /community/tithi and /agent-tithi.
// She says she is an AI (founder, 2026-12-24).
export const TITLE = TITHI.pageTitle;

export default function ContributorTithi() {
  return <TeamProfile person={TITHI} />;
}
