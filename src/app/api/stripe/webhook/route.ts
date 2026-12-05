// Keep the legacy Stripe endpoint alive during the website transition. Existing
// dashboard webhook destinations can continue delivering to this path while
// the same verified handler processes lifecycle events.
import { POST } from '../v2/webhook/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export { POST };
