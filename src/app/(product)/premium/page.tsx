import type { Metadata } from 'next';
import { PremiumMembershipScreen } from '../../../components/premium/PremiumMembershipScreen';
import './premium.css';

export const metadata: Metadata = {
  title: 'Path to Pro Premium',
  description:
    'Path to Pro Premium is $10/month for profile polish, a Premium badge, 10% off masterclasses, and discovery visibility — without gating competitive progression.',
};

export default function PremiumMembershipPage() {
  return (
    <section className="app-page-frame premium-frame" aria-label="Path to Pro Premium">
      <div className="premium-frame__scroll">
        <PremiumMembershipScreen />
      </div>
    </section>
  );
}
