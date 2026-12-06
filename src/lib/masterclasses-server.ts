import 'server-only';
import { getFirestore, type DocumentData, type Timestamp } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from './firebase-admin';
import { categories, type CategorySlug } from './categories';
import { accessForCourse, hasCourseAccess, type AccessState, type PaymentRecord } from './masterclass-access';
import type { ClassroomCourse } from './classroom';
import { billingFor, masterclassTrailers, offerFor, summarizeCourse, type CoursePage, type CourseReview } from './masterclass-catalog';
import { masterclassAccent } from './masterclass-theme';
import { cuesFromCaption, studyFromLesson, type StudyBlock, type StudyResource, type TranscriptPayload } from './lesson-study';
import { masterclasses, type Lesson, type Masterclass } from './masterclasses';
import { lockedTrioPeers } from './payments/trios';

const courseIds: Record<Masterclass['slug'], string> = {
  beginner: 'bs64jytqsop75zzV5FKr',
  intermediate: 'YptLrG7dRXf5As19GEks',
  advanced: 'P2HYKXsPngTDxPyidPzs',
  fighting: 'tO4MriPtFjmoksUbpXdQ',
};

export function masterclassCourseId(slug: string) {
  return slug in courseIds ? courseIds[slug as Masterclass['slug']] : null;
}

function publicAsset(value: unknown, prefix: string): string | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'assets.fortnitepathtopro.com') return undefined;

    if (url.pathname.startsWith(prefix)) return url.href;

    // Migrated course records store their thumbnails and course artwork under
    // the newwebsite prefix rather than the legacy /thumbnails/ prefix.
    if (
      prefix === '/thumbnails/' &&
      /^\/newwebsite\/features\/masterclasses\/[^/]+\/(?:course-artwork\.(?:jpe?g|png|webp)|.+\/thumbnail\.(?:jpe?g|png|webp))$/i.test(url.pathname)
    ) {
      return url.href;
    }

    return undefined;
  } catch { return undefined; }
}

function checkoutUrl(value: unknown) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    const allowed = url.protocol === 'https:' && (url.hostname === 'fortnitepathtopro.com' || url.hostname === 'www.fortnitepathtopro.com');
    return allowed ? url.href : null;
  } catch { return null; }
}

const checkoutMessages = {
  unavailable: 'Checkout is not connected for this purchase yet. Try again.',
  separate: 'Check these items out one at a time, then try again.',
  failed: 'Checkout could not be started. Try again.',
} as const;

async function marketingCheckout(slug: string) {
  if (!(slug in courseIds)) return null;
  try {
    const doc = await getFirestore(getFirebaseAdminApp()).collection('courses').doc(courseIds[slug as Masterclass['slug']]).get();
    const data = doc.data();
    if (!data || data.isPublic !== true) return null;
    return checkoutUrl(data.marketingUrl);
  } catch (error) {
    console.error('Unable to resolve checkout:', error instanceof Error ? error.message : 'Unknown error');
    return null;
  }
}

/** Confirm the existing marketing checkout page for these products. This app does not create a Stripe session. */
export async function resolveCheckout(slugs: string[]) {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))].slice(0, 12);
  if (!unique.length) return { ok: false as const, message: checkoutMessages.failed };
  const urls = await Promise.all(unique.map(marketingCheckout));
  if (urls.some((url) => !url)) return { ok: false as const, message: checkoutMessages.unavailable };
  const destination = urls[0]!;
  if (urls.some((url) => url !== destination)) return { ok: false as const, message: checkoutMessages.separate };
  return { ok: true as const, url: destination };
}

function oneLine(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const line = value.split(/\r?\n/).map((item) => item.trim()).find(Boolean);
  if (!line) return undefined;
  return line.length > 110 ? `${line.slice(0, 107).trimEnd()}…` : line;
}

function blockSummary(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  for (const block of value) {
    if (block && typeof block === 'object' && 'content' in block) {
      const line = oneLine(block.content);
      if (line) return line;
    }
  }
  return undefined;
}

function seconds(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.round(value);
  return undefined;
}

function clock(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function iso(value: unknown) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  if (typeof value === 'object') {
    const record = value as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof record.toDate === 'function') {
      const date = record.toDate();
      return date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
    }
    const seconds = typeof record.seconds === 'number' ? record.seconds : record._seconds;
    if (typeof seconds === 'number') return new Date(seconds * 1000).toISOString();
  }
  return null;
}

function millis(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value < 10_000_000_000 ? value * 1000 : value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    const date = (value as Timestamp).toDate();
    return Number.isNaN(date.getTime()) ? null : date.getTime();
  }
  return null;
}

type Loaded = {
  course: Masterclass;
  publishedAt: string | null;
  updatedAt: string | null;
  hasMonthly: boolean;
  hasYearly: boolean;
  oneTime: boolean;
  checkoutUrl: string | null;
};

async function load(fallback: Masterclass): Promise<Loaded> {
  const empty = { course: fallback, publishedAt: null, updatedAt: null, hasMonthly: true, hasYearly: fallback.slug !== 'fighting', oneTime: fallback.slug === 'fighting', checkoutUrl: null };
  try {
    const doc = await getFirestore(getFirebaseAdminApp()).collection('courses').doc(courseIds[fallback.slug]).get();
    const data = doc.data();
    if (!data || data.isPublic !== true || !Array.isArray(data.sections)) return empty;
    const lessons: Lesson[] = [];
    for (const section of data.sections) {
      if (!Array.isArray(section.lessons)) continue;
      const sectionTitle = typeof section.title === 'string' ? section.title.trim() : undefined;
      for (const item of section.lessons) {
        if (item.isVisible !== true || (item.type !== 'video' && item.type !== 'text') || typeof item.title !== 'string' || typeof item.id !== 'string') continue;
        const length = seconds(item.videoDurationSeconds) ?? seconds(item.duration);
        lessons.push({
          id: item.id,
          type: item.type,
          title: item.title.trim(),
          section: sectionTitle,
          summary: item.isFreePreview === true ? oneLine(item.textBody) || blockSummary(item.blocks) : undefined,
          thumbnail: publicAsset(item.videoThumbnail, '/thumbnails/'),
          durationSeconds: length,
          duration: length ? clock(length) : undefined,
          preview: item.isFreePreview === true,
        });
      }
    }
    return {
      course: {
        ...fallback,
        title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : fallback.title,
        description: typeof data.description === 'string' ? data.description : undefined,
        artwork: publicAsset(data.thumbnail, '/thumbnails/'),
        lessons,
      },
      publishedAt: iso(data.createdAt),
      updatedAt: iso(data.updatedAt),
      hasMonthly: typeof data.monthlyPriceId === 'string' && data.monthlyPriceId.length > 0,
      hasYearly: typeof data.yearlyPriceId === 'string' && data.yearlyPriceId.length > 0,
      oneTime: data.isOneTime === true || data.pricingModel === 'one-off',
      checkoutUrl: checkoutUrl(data.marketingUrl),
    };
  } catch (error) {
    console.error('Unable to load course metadata:', error instanceof Error ? error.message : 'Unknown error');
    return empty;
  }
}

function modulesFor(lessons: Lesson[]) {
  const modules: CoursePage['modules'] = [];
  for (const lesson of lessons) {
    const title = lesson.section || 'Lessons';
    const current = modules.find((module) => module.title === title);
    if (current) current.lessons.push(lesson);
    else modules.push({ id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `module-${modules.length + 1}`, title, lessons: [lesson] });
  }
  return modules;
}

function creatorFor(slug: Masterclass['slug']) {
  return slug === 'fighting' ? 'Deckzee & MariusCow' : 'Deckzee';
}

export async function getMasterclass(fallback: Masterclass): Promise<Masterclass> {
  return (await load(fallback)).course;
}

export async function getCoursePage(fallback: Masterclass): Promise<CoursePage> {
  const loaded = await load(fallback);
  const modules = modulesFor(loaded.course.lessons);
  const counts = summarizeCourse(modules);
  const billing = billingFor(loaded.course.slug, loaded);
  const reviews = await readReviews(courseIds[loaded.course.slug]);
  return {
    slug: loaded.course.slug,
    title: loaded.course.title,
    difficulty: loaded.course.difficulty,
    description: loaded.course.description?.trim() || '',
    creator: creatorFor(loaded.course.slug),
    trailerId: masterclassTrailers[loaded.course.slug],
    publishedAt: loaded.publishedAt,
    updatedAt: loaded.updatedAt,
    modules,
    billing,
    offer: offerFor(loaded.course.slug, billing),
    reviews,
    ...counts,
  };
}

async function readReviews(courseId: string): Promise<CourseReview[]> {
  try {
    const snap = await getFirestore(getFirebaseAdminApp()).collection('courses').doc(courseId).collection('reviews').limit(12).get();
    const reviews: CourseReview[] = [];
    for (const doc of snap.docs) {
      const data = doc.data();
      const name = typeof data.displayName === 'string' ? data.displayName.trim() : typeof data.name === 'string' ? data.name.trim() : '';
      const excerpt = oneLine(data.body) || oneLine(data.excerpt) || oneLine(data.text);
      const rating = typeof data.rating === 'number' && data.rating >= 1 && data.rating <= 5 ? Math.round(data.rating) : null;
      const createdAt = iso(data.createdAt) || (typeof data.createdAt === 'string' ? data.createdAt : null);
      if (!name || !excerpt || rating == null || !createdAt) continue;
      reviews.push({ id: doc.id, name, rating, createdAt, excerpt, verified: data.verifiedPurchaser === true || data.verified === true });
    }
    return reviews.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)).slice(0, 3);
  } catch (error) {
    console.error('Unable to load reviews:', error instanceof Error ? error.message : 'Unknown error');
    return [];
  }
}

function paymentRecord(data: DocumentData): PaymentRecord {
  return {
    courseId: typeof data.courseId === 'string' ? data.courseId : undefined,
    productId: typeof data.productId === 'string' ? data.productId : undefined,
    stableProductId: typeof data.stableProductId === 'string' ? data.stableProductId : undefined,
    entitlementKind: typeof data.entitlementKind === 'string' ? data.entitlementKind : undefined,
    reconciliationStatus: typeof data.reconciliationStatus === 'string' ? data.reconciliationStatus : undefined,
    lifecycleStatus: typeof data.lifecycleStatus === 'string' ? data.lifecycleStatus : undefined,
    roomType: typeof data.roomType === 'string' ? data.roomType : undefined,
    stripeSubscriptionId: typeof data.stripeSubscriptionId === 'string' ? data.stripeSubscriptionId : undefined,
    expiresAt: millis(data.expiresAt),
    accessEndsAt: millis(data.accessEndsAt),
  };
}

export async function readCourseAccess(uid: string, slug: Masterclass['slug']): Promise<{ state: AccessState; completedLessonIds: string[] }> {
  const db = getFirestore(getFirebaseAdminApp());
  const user = db.collection('users').doc(uid);
  const [payments, progress] = await Promise.all([
    user.collection('payments').get(),
    user.collection('course_progress').get(),
  ]);
  let state = accessForCourse(courseIds[slug], payments.docs.map((doc) => paymentRecord(doc.data())));
  if (!hasCourseAccess(state)) {
    const peers = await lockedTrioPeers(uid);
    const peerPayments = await Promise.all(peers.map(peer => db.collection('users').doc(peer).collection('payments').get()));
    if (peerPayments.some(snapshot => hasCourseAccess(accessForCourse(courseIds[slug], snapshot.docs.map(doc => paymentRecord(doc.data())).filter(record => record.roomType !== 'trio'))))) state = 'trio';
  }
  const courseId = courseIds[slug];
  const completed = new Set<string>();
  for (const doc of progress.docs) {
    const data = doc.data();
    if (doc.id !== courseId && data.courseId !== courseId) continue;
    if (!Array.isArray(data.completedLessons)) continue;
    for (const id of data.completedLessons) if (typeof id === 'string') completed.add(id);
  }
  return { state, completedLessonIds: [...completed] };
}

export async function readActiveSubscriptions(uid: string): Promise<CategorySlug[]> {
  const payments = await getFirestore(getFirebaseAdminApp()).collection('users').doc(uid).collection('payments').get();
  const records = payments.docs.map((doc) => paymentRecord(doc.data()));
  const premiumId = process.env.TRIO_PREMIUM_PRODUCT_ID || '';
  return categories.filter(({ slug }) => {
    const id = slug === 'coaching' ? premiumId : courseIds[slug];
    return Boolean(id) && hasCourseAccess(accessForCourse(id, records));
  }).map(({ slug }) => slug);
}

export async function getClassroom(slug: string): Promise<ClassroomCourse | null> {
  const courseId = masterclassCourseId(slug);
  const fallback = masterclasses.find((item) => item.slug === slug);
  if (!courseId || !fallback) return null;
  const page = await getCoursePage(fallback);
  return { slug: fallback.slug, courseId, title: page.title, creator: page.creator, accent: masterclassAccent(fallback.slug), modules: page.modules };
}

type LessonStudy = { notes: StudyBlock[]; resources: StudyResource[]; transcript: TranscriptPayload };

async function lessonStudy(lesson: { textBody?: unknown; blocks?: unknown; captionVideoId?: unknown }): Promise<LessonStudy> {
  const study = studyFromLesson(lesson);
  const captionId = typeof lesson.captionVideoId === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(lesson.captionVideoId) ? lesson.captionVideoId : '';
  if (!captionId) return { ...study, transcript: { status: 'unavailable' } };
  try {
    const snap = await getFirestore(getFirebaseAdminApp()).collection('videoCaptions').doc(captionId).get();
    return { ...study, transcript: cuesFromCaption(snap.data()) };
  } catch (error) {
    console.error('Unable to load transcript:', error instanceof Error ? error.message : 'Unknown error');
    return { ...study, transcript: { status: 'unavailable' } };
  }
}

export async function readLessonDelivery(slug: Masterclass['slug'], lessonId: string, uid: string | null) {
  const doc = await getFirestore(getFirebaseAdminApp()).collection('courses').doc(courseIds[slug]).get();
  const data = doc.data();
  if (!data || data.isPublic !== true || !Array.isArray(data.sections)) return { status: 404 as const, error: 'This lesson is not available.' };
  let lesson: { type?: string; isVisible?: boolean; isFreePreview?: boolean; videoUrl?: unknown; textBody?: unknown; blocks?: unknown; captionVideoId?: unknown; videoDurationSeconds?: unknown; duration?: unknown; gaplessReplayUrl?: unknown } | null = null;
  for (const section of data.sections) {
    if (!Array.isArray(section.lessons)) continue;
    const match = section.lessons.find((item: { id?: string }) => item.id === lessonId);
    if (match) { lesson = match; break; }
  }
  if (!lesson || lesson.isVisible !== true || (lesson.type !== 'video' && lesson.type !== 'text')) return { status: 404 as const, error: 'This lesson is not available.' };
  const preview = lesson.isFreePreview === true;
  if (!preview) {
    if (!uid) return { status: 401 as const, error: 'Sign in to open this lesson.' };
    const access = await readCourseAccess(uid, slug);
    if (access.state !== 'owned' && access.state !== 'subscribed' && access.state !== 'trio') return { status: 403 as const, error: 'This lesson is locked.' };
  }
  const study = await lessonStudy(lesson);
  const durationSeconds = seconds(lesson.videoDurationSeconds) ?? seconds(lesson.duration) ?? null;
  if (lesson.type === 'text') {
    const written = typeof lesson.textBody === 'string' ? lesson.textBody.trim() : '';
    const fromNotes = study.notes.filter((note): note is Extract<StudyBlock, { type: 'text' }> => note.type === 'text').map((note) => note.content).join('\n\n');
    const image = study.notes.find((note): note is Extract<StudyBlock, { type: 'image' }> => note.type === 'image');
    const body = written || fromNotes || image?.alt || '';
    return body || study.notes.length ? { status: 200 as const, kind: 'text' as const, body, durationSeconds, ...study } : { status: 404 as const, error: 'This lesson is not available.' };
  }
  const url = publicAsset(lesson.videoUrl, '/');
  const scheduleReplay = 'https://gapless.gg/embed/fn/76ecfa554107e9c30b4451d7/tools/replay-analyzer?job=19707f5f-01bb-4cad-bc03-aa75723182c1';
  const gaplessReplayUrl = slug === 'beginner' && lessonId === 'e3a61ccf-878f-4e92-8891-c41552d56270'
    ? scheduleReplay
    : typeof lesson.gaplessReplayUrl === 'string' && lesson.gaplessReplayUrl
      ? lesson.gaplessReplayUrl
      : 'https://gapless.gg/embed/replay/76ecfa554107e9c30b4451d7/25e154a5-0ce4-4e8b-b383-109513e06287';
  return url ? { status: 200 as const, kind: 'video' as const, url, durationSeconds, ...study, gaplessReplayUrl } : { status: 404 as const, error: 'This lesson video is not available.' };
}

/** Only return public card metadata. Never serialize course documents or lesson URLs. */
export async function getMasterclassCards(fallbacks: Masterclass[]): Promise<Masterclass[]> {
  try {
    const db = getFirestore(getFirebaseAdminApp());
    const refs = fallbacks.map((course) => db.collection('courses').doc(courseIds[course.slug]));
    const docs = await db.getAll(...refs, { fieldMask: ['title', 'thumbnail', 'isPublic'] });
    return fallbacks.map((course, index) => {
      const data = docs[index].data();
      if (!data || data.isPublic !== true) return course;
      return { ...course, title: typeof data.title === 'string' ? data.title : course.title, artwork: publicAsset(data.thumbnail, '/thumbnails/') };
    });
  } catch (error) {
    console.error('Unable to load masterclass artwork:', error instanceof Error ? error.message : 'Unknown error');
    return fallbacks;
  }
}

