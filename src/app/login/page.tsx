import type { Metadata } from 'next';
import { LoginScreen } from './LoginScreen';

export const metadata: Metadata = {
  title: 'Login',
  description: 'Sign in to your Path to Pro account.',
};

type SearchParams = Promise<{ mode?: string; invite?: string }>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const { mode, invite } = await searchParams;
  return <LoginScreen initialMode={mode === 'create' ? 'create' : 'login'} initialInvite={invite} />;
}
