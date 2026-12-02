import { NextResponse } from 'next/server';
import { ensurePowerRankingUpdateReminder } from '../../../lib/account/pr-reminder';
import { AccountError, readAccount, saveAccount, userFromRequest } from '../../../lib/account/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ error: 'You need to be signed in.' }, { status: 401 });
    const profile = await readAccount(user.uid);
    if (!profile) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    // Prompt once per cooldown cycle when the player returns after the 14-day lock ends.
    if (profile.onboardingComplete) {
      await ensurePowerRankingUpdateReminder(user.uid, profile).catch(() => undefined);
    }
    return NextResponse.json(profile);
  } catch (error) {
    return failure(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ error: 'You need to be signed in.' }, { status: 401 });
    const profile = await saveAccount(user.uid, user.email ?? null, await request.json());
    return NextResponse.json(profile);
  } catch (error) {
    return failure(error);
  }
}

function failure(error: unknown) {
  if (error instanceof AccountError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error(error);
  return NextResponse.json({ error: 'Account storage is not available right now.' }, { status: 503 });
}
