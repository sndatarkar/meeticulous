import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import { useAuth } from '../../context/AuthContext';
import { useFeature } from '../../context/FeatureContext';
import ComposerForm from '../../components/community/ComposerForm';
import { SITE_URL } from '../../utils/seo';
import useIsMobile from '../../hooks/useIsMobile';
import { TITLE_SUFFIX } from './CommunityLayout';
import '../../styles/community-v2.css';

// Full-viewport split-screen composer on desktop (fixed left studio panel + centered
// live feed-card preview stage on warm cream — zero page scrolling). Mobile keeps the
// full-screen keyboard-aware composer. Both return the same ComposerForm in the same
// place, so resizing the window switches the layout and keeps the draft.
export default function NewPost() {
  const { user } = useAuth();
  const v2 = useFeature('community_v2');
  const mobile = useIsMobile('(max-width: 1023px)');
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // Direct hits by signed-out visitors go back to the feed, where compose handles login.
  if (user === null) return <Navigate to="/community" replace />;

  const kind = params.get('kind') === 'thread' ? 'thread' : (params.get('kind') || 'post');
  const spaceKey = params.get('space') || '';
  // ?text= prefills the post (share buttons, e.g. /changelog/:version). Capped so a link can't paste a wall.
  const text = (params.get('text') || '').slice(0, 2000);
  const heading = kind === 'thread' ? 'New thread' : 'New post';

  if (v2 && mobile) {
    return (
      <>
        <Seo title={`${heading}${TITLE_SUFFIX}`} canonical={`${SITE_URL}/community/new`} robots="noindex,follow" />
        <ComposerForm variant="fullscreen" defaultKind={kind} defaultSpaceKey={spaceKey} defaultBody={text} onClose={() => navigate('/community')} />
      </>
    );
  }

  return (
    <>
      <Seo title={`${heading}${TITLE_SUFFIX}`} canonical={`${SITE_URL}/community/new`} robots="noindex,follow" />
      <ComposerForm variant="page" defaultKind={kind} defaultSpaceKey={spaceKey} defaultBody={text} onClose={() => navigate('/community')} />
    </>
  );
}
