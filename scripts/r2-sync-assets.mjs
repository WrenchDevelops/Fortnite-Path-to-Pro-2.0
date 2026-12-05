import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { PutObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(match[1] in process.env) || process.env[match[1]] === '') {
      process.env[match[1]] = value;
    }
  }
}

loadEnv('.env.local');

const required = [
  'R2_ENDPOINT',
  'R2_BUCKET',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_PUBLIC_URL',
];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing ${key} in environment / .env.local`);
    process.exit(1);
  }
}

const dryRun = process.argv.includes('--dry-run');
const force = process.argv.includes('--force');
const concurrency = Number(process.env.R2_SYNC_CONCURRENCY || 8);

const CONTENT_TYPES = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.svg', 'image/svg+xml'],
  ['.webm', 'video/webm'],
  ['.mp4', 'video/mp4'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
  ['.json', 'application/json'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.md', 'text/markdown; charset=utf-8'],
]);

const SOURCES = [
  { local: 'Screenshots', prefix: 'screenshots' },
  { local: 'Character designs', prefix: 'character-designs' },
  { local: 'public', prefix: '' },
  { local: 'src/assets', prefix: 'assets' },
];

const client = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store' || entry.name === 'Thumbs.db') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function contentTypeFor(filePath) {
  return CONTENT_TYPES.get(path.extname(filePath).toLowerCase()) || 'application/octet-stream';
}

function cacheControlFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.txt' || ext === '.json' || ext === '.md') {
    return 'public, max-age=300';
  }
  return 'public, max-age=31536000, immutable';
}

async function mapPool(items, limit, worker) {
  let index = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index;
      index += 1;
      await worker(items[current], current);
    }
  });
  await Promise.all(runners);
}

async function shouldUpload(key, size, etagLocal) {
  if (force) return true;
  try {
    const head = await client.send(
      new HeadObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }),
    );
    if (Number(head.ContentLength) === size) {
      const remoteEtag = (head.ETag || '').replaceAll('"', '');
      if (!remoteEtag || remoteEtag === etagLocal) return false;
      // Same size is enough to skip for bulk screenshot sync.
      return false;
    }
    return true;
  } catch (error) {
    if (error?.$metadata?.httpStatusCode === 404 || error?.name === 'NotFound' || error?.Code === 'NotFound') {
      return true;
    }
    throw error;
  }
}

const jobs = [];
for (const source of SOURCES) {
  const root = path.resolve(source.local);
  if (!fs.existsSync(root)) {
    console.warn(`skip missing folder: ${source.local}`);
    continue;
  }
  for (const file of walk(root)) {
    const relative = toPosix(path.relative(root, file));
    const key = source.prefix ? `${source.prefix}/${relative}` : relative;
    jobs.push({ file, key, source: source.local });
  }
}

console.log(`Planning ${jobs.length} objects → ${process.env.R2_BUCKET}`);
if (dryRun) {
  for (const job of jobs.slice(0, 30)) console.log(' ', job.key);
  if (jobs.length > 30) console.log(`  … ${jobs.length - 30} more`);
  process.exit(0);
}

const stats = { uploaded: 0, skipped: 0, failed: 0 };
const failures = [];

await mapPool(jobs, concurrency, async (job) => {
  const body = fs.readFileSync(job.file);
  const etagLocal = createHash('md5').update(body).digest('hex');
  try {
    const uploadNeeded = await shouldUpload(job.key, body.length, etagLocal);
    if (!uploadNeeded) {
      stats.skipped += 1;
      return;
    }
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: job.key,
        Body: body,
        ContentType: contentTypeFor(job.file),
        CacheControl: cacheControlFor(job.file),
      }),
    );
    stats.uploaded += 1;
    if (stats.uploaded % 25 === 0) {
      console.log(`uploaded ${stats.uploaded}, skipped ${stats.skipped}, failed ${stats.failed}`);
    }
  } catch (error) {
    stats.failed += 1;
    failures.push({ key: job.key, message: error?.message || String(error) });
  }
});

const publicBase = process.env.R2_PUBLIC_URL.replace(/\/$/, '');
console.log(JSON.stringify({ ...stats, publicBase, samples: [
  `${publicBase}/screenshots/`,
  `${publicBase}/character-designs/`,
  `${publicBase}/discover/official-trailer.webp`,
  `${publicBase}/masterclasses/beginner.png`,
]}, null, 2));

if (failures.length) {
  console.error('Failures:');
  for (const failure of failures.slice(0, 20)) {
    console.error(` - ${failure.key}: ${failure.message}`);
  }
  process.exit(1);
}
