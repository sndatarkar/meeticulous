// Settings / Plan & billing — Kept. Two views of the same UpgradePlan logic (real plan
// state, Razorpay checkout, gift/billing, prices from subscription_plans):
//  • Starter host: the offer, full width, without the Settings list beside it. They came
//    to buy; plan facts and a second menu pushed the price below the fold.
//  • Paying or gifted host: the billing view inside the Settings shell.
import { useAuth } from '../context/AuthContext';
import { isFreePlan } from '../utils/themeUtils';
import UpgradePlan from './UpgradePlan';
import SettingsShell from './settings/SettingsShell';

const UpgradePlanV2 = () => {
  const { user } = useAuth();
  // An active mandate on renewal day reads free (plan_expires_at = period end) until the
  // charge webhook lands: it is about to renew, so it keeps the billing view, not the offer.
  const renewing = user?.has_payment_mandate && user?.subscription_status === 'active';
  if (isFreePlan(user?.plan) && !user?.gift && !renewing) return <UpgradePlan embedded offer />;
  return (
    <SettingsShell pane="plan" sub="Your plan, what Pro adds, and how you pay.">
      <UpgradePlan embedded />
    </SettingsShell>
  );
};

export default UpgradePlanV2;
