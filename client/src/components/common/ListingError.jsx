import ErrorPage from '../../pages/ErrorPage';
import TransientError from '../error/TransientError';
import RenamedHostRedirect from './RenamedHostRedirect';
import { isNotFoundError } from '../../utils/fetchError';

// A product, course or service that could not be shown. Only a real 404 means it is gone (or
// hidden); anything else is a slow server or a dropped connection, and must never tell a buyer,
// or a search engine, that a live listing does not exist.
export const listingFailure = (err) => (isNotFoundError(err) ? 'gone' : 'failed');

export default function ListingError({ failure, what, username }) {
  if (failure === 'failed') return <TransientError message={`This ${what} didn’t load. Please try again.`} />;
  return (
    <RenamedHostRedirect username={username}>
      <ErrorPage code={404} title={`This ${what} isn’t available`}
        message="It may have been hidden or removed. The host’s page shows what they offer now."
        ctaLabel="See the host’s page" ctaTo={`/${username}`} />
    </RenamedHostRedirect>
  );
}
