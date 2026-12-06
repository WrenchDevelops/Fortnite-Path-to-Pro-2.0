import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { GetBucketCorsCommand, PutBucketCorsCommand, PutObjectCommand, type CORSRule } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { masterclassCourseId } from '../masterclasses-server';
import { masterclasses, type MasterclassSlug } from '../masterclasses';
import { isGaplessReplayUrl } from '../lesson-study';
import { getR2Storage } from '../r2';
import { AdminError } from './auth';

const MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const uploadOrigins = [
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'https://fortnitepathtopro.com',
  'https://www.fortnitepathtopro.com',
  'https://path-to-pro-six.vercel.app',
];

export type AdminCourseOption = {
  slug: MasterclassSlug;
  title: string;
  sections: string[];
};

function courseSlug(value: unknown): MasterclassSlug {
  if (typeof value !== 'string' || !masterclasses.some((course) => course.slug === value)) {
    throw new AdminError('Choose a masterclass.', 400);
  }
  return value as MasterclassSlug;
}

function cleanText(value: unknown, label: string, max: number) {
  if (typeof value !== 'string') throw new AdminError(`Enter a ${label}.`, 400);
  const text = value.replace(/\u0000/g, '').trim();
  if (!text) throw new AdminError(`Enter a ${label}.`, 400);
  if (text.length > max) throw new AdminError(`${label[0]!.toUpperCase()}${label.slice(1)} must be ${max} characters or fewer.`, 400);
  return text;
}

function optionalText(value: unknown, max: number) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string') throw new AdminError('Description could not be read.', 400);
  return value.replace(/\u0000/g, '').trim().slice(0, max);
}

function lessonIdFromTitle(title: string) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  const suffix = createHash('sha1').update(randomUUID()).digest('hex').slice(0, 8);
  return `${slug || 'lesson'}-${suffix}`;
}

function extensionFor(type: string, fileName: string) {
  if (type === 'video/webm') return 'webm';
  if (type === 'video/quicktime') return 'mov';
  const fromName = fileName.split('.').pop()?.toLowerCase();
  if (fromName === 'webm' || fromName === 'mov' || fromName === 'mp4') return fromName;
  return 'mp4';
}

function videoPublicUrl(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) throw new AdminError('Upload a video first.', 400);
  try {
    const url = new URL(value.trim());
    const publicBase = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
    if (url.protocol !== 'https:' || !publicBase || url.origin !== new URL(publicBase).origin) {
      throw new AdminError('Video must be stored on Path to Pro assets.', 400);
    }
    return url.href.split('?')[0]!;
  } catch (error) {
    if (error instanceof AdminError) throw error;
    throw new AdminError('Video must be stored on Path to Pro assets.', 400);
  }
}

let uploadCorsReady = false;
async function ensureUploadCors() {
  if (uploadCorsReady) return;
  const { bucket, client } = getR2Storage();
  let rules: CORSRule[] = [];
  try {
    rules = (await client.send(new GetBucketCorsCommand({ Bucket: bucket }))).CORSRules ?? [];
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name !== 'NoSuchCORSConfiguration' && name !== 'NotFound') return;
  }
  const hasPut = rules.some((rule) => {
    const origins = new Set(rule.AllowedOrigins ?? []);
    const methods = new Set(rule.AllowedMethods ?? []);
    return uploadOrigins.every((origin) => origins.has(origin)) && methods.has('PUT');
  });
  if (!hasPut) {
    rules.push({
      AllowedOrigins: uploadOrigins,
      AllowedMethods: ['PUT', 'GET', 'HEAD'],
      AllowedHeaders: ['*'],
      ExposeHeaders: ['ETag'],
      MaxAgeSeconds: 3600,
    });
    await client.send(new PutBucketCorsCommand({ Bucket: bucket, CORSConfiguration: { CORSRules: rules } }));
  }
  uploadCorsReady = true;
}

export async function listAdminCourses(): Promise<AdminCourseOption[]> {
  const db = getFirestore(getFirebaseAdminApp());
  return Promise.all(masterclasses.map(async (course) => {
    const id = masterclassCourseId(course.slug);
    if (!id) return { slug: course.slug, title: course.title, sections: [] as string[] };
    try {
      const data = (await db.collection('courses').doc(id).get()).data();
      const sections = Array.isArray(data?.sections)
        ? data.sections
          .map((section: { title?: unknown }) => typeof section?.title === 'string' ? section.title.trim() : '')
          .filter(Boolean)
        : [];
      return {
        slug: course.slug,
        title: typeof data?.title === 'string' && data.title.trim() ? data.title.trim() : course.title,
        sections: [...new Set(sections as string[])],
      };
    } catch {
      return { slug: course.slug, title: course.title, sections: [] as string[] };
    }
  }));
}

export async function createLessonUploadUrl(input: unknown) {
  if (!input || typeof input !== 'object') throw new AdminError('Upload details could not be read.', 400);
  const body = input as Record<string, unknown>;
  const slug = courseSlug(body.slug);
  const fileName = cleanText(body.fileName, 'file name', 180);
  const contentType = cleanText(body.contentType, 'file type', 80).toLowerCase();
  const size = typeof body.size === 'number' ? body.size : Number(body.size);
  if (!VIDEO_TYPES.has(contentType)) throw new AdminError('Choose an MP4, WebM, or MOV video.', 400);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_VIDEO_BYTES) {
    throw new AdminError('Choose a video under 2 GB.', 400);
  }

  await ensureUploadCors();
  const lessonId = lessonIdFromTitle(typeof body.title === 'string' ? body.title : fileName);
  const extension = extensionFor(contentType, fileName);
  const key = `videos/${slug}/${lessonId}.${extension}`;
  const { bucket, client, publicUrl } = getR2Storage();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 60 * 30 });
  return {
    lessonId,
    key,
    uploadUrl,
    publicUrl: `${publicUrl}/${key}`,
    contentType,
  };
}

export async function publishLesson(input: unknown) {
  if (!input || typeof input !== 'object') throw new AdminError('Lesson details could not be read.', 400);
  const body = input as Record<string, unknown>;
  const slug = courseSlug(body.slug);
  const title = cleanText(body.title, 'lesson name', 120);
  const category = cleanText(body.category, 'category', 80);
  const description = optionalText(body.description, 4000);
  const videoUrl = videoPublicUrl(body.videoUrl);
  const lessonId = typeof body.lessonId === 'string' && /^[a-z0-9-]{3,80}$/.test(body.lessonId)
    ? body.lessonId
    : lessonIdFromTitle(title);
  const freePreview = body.freePreview === true;
  const replayInput = optionalText(body.gaplessReplayUrl, 500);
  let gaplessReplayUrl = '';
  if (replayInput) {
    if (!isGaplessReplayUrl(replayInput)) throw new AdminError('Enter a valid GAPLESS replay or replay analyzer URL.', 400);
    gaplessReplayUrl = new URL(replayInput).href;
  }
  const durationSeconds = typeof body.durationSeconds === 'number' && Number.isFinite(body.durationSeconds) && body.durationSeconds > 0
    ? Math.round(body.durationSeconds)
    : undefined;

  const courseId = masterclassCourseId(slug);
  if (!courseId) throw new AdminError('That masterclass is not available.', 400);

  const lesson = {
    id: lessonId,
    title,
    type: 'video' as const,
    isVisible: true,
    isFreePreview: freePreview,
    videoUrl,
    ...(gaplessReplayUrl ? { gaplessReplayUrl } : {}),
    ...(description ? { textBody: description } : {}),
    ...(durationSeconds ? { videoDurationSeconds: durationSeconds } : {}),
  };

  const ref = getFirestore(getFirebaseAdminApp()).collection('courses').doc(courseId);
  await getFirestore(getFirebaseAdminApp()).runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new AdminError('That masterclass is not available.', 404);
    const data = snap.data() || {};
    const sections = Array.isArray(data.sections) ? [...data.sections] : [];
    const index = sections.findIndex((section) => section && typeof section === 'object' && typeof section.title === 'string' && section.title.trim() === category);
    if (index >= 0) {
      const current = sections[index] as { title?: string; lessons?: unknown[] };
      const lessons = Array.isArray(current.lessons) ? [...current.lessons] : [];
      if (lessons.some((item) => item && typeof item === 'object' && (item as { id?: string }).id === lessonId)) {
        throw new AdminError('A lesson with this id already exists.', 409);
      }
      lessons.push(lesson);
      sections[index] = { ...current, title: category, lessons };
    } else {
      sections.push({ title: category, lessons: [lesson] });
    }
    tx.set(ref, { sections, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  });

  return {
    slug,
    lessonId,
    title,
    category,
    videoUrl,
    href: `/learn/${slug}/${encodeURIComponent(lessonId)}`,
  };
}
