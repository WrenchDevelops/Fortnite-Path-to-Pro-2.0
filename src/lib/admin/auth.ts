import 'server-only';

import { userFromRequest } from '../account/server';

export class AdminError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Require a signed-in Firebase user with the admin custom claim. */
export async function requireAdmin(request: Request) {
  let user;
  try {
    user = await userFromRequest(request);
  } catch (error) {
    if (error instanceof Error && 'status' in error && (error as { status?: number }).status === 503) {
      throw new AdminError('Administrator access could not be verified right now.', 503);
    }
    throw error;
  }
  if (!user) throw new AdminError('You need to be signed in.', 401);
  if (user.admin !== true) throw new AdminError('Only administrators can access this area.', 403);
  return user;
}
