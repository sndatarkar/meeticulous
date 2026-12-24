import Seo from '../components/common/Seo';
import ContributorTithi, { TITLE } from './community/ContributorTithi';
import { ogCard } from '../config/ogImages';
import { SITE_URL } from '../utils/seo';

// /agent-tithi: where her name in the community leads. The page itself is /community/tithi's.
export default function AgentTithi() {
  return (
    <>
      <Seo
        title={TITLE}
        description="Tithi is Meeticulous' AI community manager: she welcomes new creators to the community, answers everyday questions and posts the release notes."
        canonical={`${SITE_URL}/agent-tithi`}
        image={ogCard('agent-tithi')}
      />
      <ContributorTithi />
    </>
  );
}
