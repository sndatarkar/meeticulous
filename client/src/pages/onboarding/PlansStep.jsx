// Onboarding's last step: pick a plan and go live. Since 2026-12-18 it is the shared
// plan checkout (pages/upgrade/PlanCheckout.jsx, mode "onboarding"): Pro yearly first,
// Pro monthly, Starter last ("Go live free"). This file only adds the resume guard.
import useOnboardingGuard from './useOnboardingGuard';
import PlanCheckout from '../upgrade/PlanCheckout';
import { AgentMarch } from '../../components/loaders/MeeticulousLoader';

export default function PlansStep() {
  const ready = useOnboardingGuard();
  if (!ready) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <AgentMarch label="Loading plans…" />
      </div>
    );
  }
  return <PlanCheckout mode="onboarding" />;
}
