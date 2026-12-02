# Cloudflare R2

The server-side client in `src/lib/r2.ts` reads the five `R2_*` variables shown in `.env.example`. For local development, put them in `.env.local`; configure the same variables in the deployment environment. The endpoint is the account-level S3 endpoint, while `R2_BUCKET` is the bucket name. The public URL is for public assets only; do not place private data in this publicly accessible bucket.

Use an R2 token scoped to `fp2p-content` with object read and write permissions. The S3 credentials must remain server-side. Signed-in players upload profile pictures through `POST /api/avatar`. The server checks the Firebase ID token, accepts PNG, JPG, or WebP files up to 5 MB, and stores them at `profiles/{uid}/avatar.*`. The public URL is saved on the Firebase account.

Player-report screenshots use unguessable keys under `report-evidence/{uid}/` via `POST /api/chat/report-evidence`. Do not expose those objects through the public asset URL; administrators load them only through `GET /api/admin/reports/evidence`.
