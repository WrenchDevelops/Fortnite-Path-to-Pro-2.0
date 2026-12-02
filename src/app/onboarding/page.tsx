import type { Metadata } from 'next';
import { OnboardingScreen } from './OnboardingScreen';

export const metadata: Metadata = {
  title: 'Suit up',
  description: 'Choose the username other players will see on Path to Pro.',
};

export default function OnboardingPage() {
  return <OnboardingScreen />;
}
