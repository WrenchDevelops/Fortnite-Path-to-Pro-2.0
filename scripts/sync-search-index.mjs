import { createHash, randomUUID } from 'node:crypto';
import { applicationDefault, cert, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { embed } from './search-embeddings.mjs';

if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  const nextEnv = (await import('@next/env')).default;
  nextEnv.loadEnvConfig(process.cwd());
}
const credential = process.env.FIREBASE_SERVICE_ACCOUNT_JSON ? cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) : applicationDefault();
const db = getFirestore(initializeApp({ credential, projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID }));
const courses = { beginner: 'bs64jytqsop75zzV5FKr', intermediate: 'YptLrG7dRXf5As19GEks', advanced: 'P2HYKXsPngTDxPyidPzs', fighting: 'tO4MriPtFjmoksUbpXdQ' };
const index = db.collection('masterclassSearchSegments');
const lock = db.collection('searchSystem').doc('index-lock');
const tokens = text => { const words = clean(text).toLowerCase().match(/[a-z0-9]+/g) || []; const result = new Set(); for (const word of words) { if (word.length < 2) continue; result.add(`w:${word}`); if (word.length >= 4) for (let i = 0; i <= word.length - 3; i++) result.add(`g:${word.slice(i, i + 3)}`); } return [...result]; };
const digest = text => createHash('sha256').update(text).digest('hex');
const clean = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
const chunks = text => clean(text).match(/.{1,650}(?:\s|$)|\S{1,650}/g)?.map(clean).filter(Boolean) || [];

async function candidates() {
  const docs = await db.getAll(...Object.values(courses).map(id => db.collection('courses').doc(id)));
  const captions = new Set();
  for (const doc of docs) for (const section of Array.isArray(doc.get('sections')) ? doc.get('sections') : []) for (const lesson of Array.isArray(section?.lessons) ? section.lessons : []) if (lesson?.isVisible === true && typeof lesson.captionVideoId === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(lesson.captionVideoId)) captions.add(lesson.captionVideoId);
  const captionData = new Map();
  const ids = [...captions];
  for (let i = 0; i < ids.length; i += 100) for (const snap of await db.getAll(...ids.slice(i, i + 100).map(id => db.collection('videoCaptions').doc(id)))) captionData.set(snap.id, snap.data());
  const result = [];
  function add(slug, lessonId, kind, number, text, timestamp = null) {
    if (!text) return;
    const id = digest(`${slug}\0${lessonId}\0${kind}\0${number}`);
    const contentHash = digest(`minilm-q8-v2\0${text}`);
    result.push({ id, slug, lessonId, kind, timestamp, text, contentHash });
  }
  for (const doc of docs) {
    const slug = Object.keys(courses).find(key => courses[key] === doc.id);
    const data = doc.data();
    if (!slug || !data || data.isPublic !== true || !Array.isArray(data.sections)) continue;
    const courseTitle = clean(data.title);
    chunks(`${courseTitle} ${clean(data.description)}`).forEach((text, i) => add(slug, '', 'course', i, text));
    for (const section of data.sections) for (const lesson of Array.isArray(section?.lessons) ? section.lessons : []) {
      if (!lesson || typeof lesson !== 'object') continue;
      if (lesson.isVisible !== true || !['video','text'].includes(lesson.type) || typeof lesson.id !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(lesson.id)) continue;
      const context = `${courseTitle} ${clean(section.title)} ${clean(lesson.title)}`;
      add(slug, lesson.id, 'title', 0, `${context} ${clean(lesson.description)}`);
      const notes = [lesson.textBody, ...(Array.isArray(lesson.blocks) ? lesson.blocks.filter(block => block?.type === 'text').map(block => block.content) : [])].map(clean).filter(Boolean).join(' ');
      chunks(notes).forEach((text, i) => add(slug, lesson.id, 'note', i, `${context}. ${text}`));
      const caption = captionData.get(lesson.captionVideoId);
      if (caption?.captionStatus !== 'ready' || !Array.isArray(caption.polishedSegments)) continue;
      const cues = caption.polishedSegments.filter(cue => clean(cue?.text) && Number.isFinite(Number(cue?.start)) && Number(cue.start) >= 0).sort((a,b) => Number(a.start) - Number(b.start));
      let current = [], length = 0, sequence = 0;
      const flush = () => { if (current.length) add(slug, lesson.id, 'transcript', sequence++, `${context}. ${current.map(cue => clean(cue.text)).join(' ')}`, Math.floor(Number(current[0].start))); current = []; length = 0; };
      for (const cue of cues) { const size = clean(cue.text).length; if (current.length && (length + size > 650 || Number(cue.start) - Number(current[0].start) > 60)) flush(); current.push(cue); length += size; }
      flush();
    }
  }
  return result;
}
async function sync() {
  const owner = randomUUID(), now = Date.now();
  const acquired = await db.runTransaction(async tx => { const snap = await tx.get(lock); if (Number(snap.get('expiresAt')) > now) return false; tx.set(lock, { owner, expiresAt: now + 30 * 60_000 }); return true; });
  if (!acquired) return false;
  try {
    await db.collection('searchSystem').doc('index-status').set({ state: 'indexing', startedAt: Date.now() }, { merge: true });
    const desired = await candidates();
    const existing = new Map((await index.get()).docs.map(doc => [doc.id, doc]));
    const changed = desired.filter(item => existing.get(item.id)?.get('contentHash') !== item.contentHash);
    const metadataOnly = desired.filter(item => existing.has(item.id) && existing.get(item.id)?.get('contentHash') === item.contentHash && existing.get(item.id)?.get('timestamp') !== item.timestamp);
    for (let i = 0; i < metadataOnly.length; i += 400) { const batch = db.batch(); for (const item of metadataOnly.slice(i, i + 400)) batch.update(index.doc(item.id), { timestamp: item.timestamp }); await batch.commit(); }
    for (let i = 0; i < changed.length; i += 16) {
      const items = changed.slice(i, i + 16);
      const vectors = await embed(items.map(item => item.text));
      const batch = db.batch();
      items.forEach((item, offset) => batch.set(index.doc(item.id), { slug: item.slug, lessonId: item.lessonId, kind: item.kind, timestamp: item.timestamp, contentHash: item.contentHash, searchText: item.text, searchTokens: tokens(item.text), embedding: FieldValue.vector(vectors[offset]) }));
      await batch.commit();
    }
    const wanted = new Set(desired.map(item => item.id));
    const obsolete = [...existing.keys()].filter(id => !wanted.has(id));
    for (let i = 0; i < obsolete.length; i += 400) { const batch = db.batch(); for (const id of obsolete.slice(i, i + 400)) batch.delete(index.doc(id)); await batch.commit(); }
    await db.collection('searchSystem').doc('index-status').set({ state: 'ready', segmentCount: desired.length, completedAt: Date.now() });
    console.log(`Search index: ${desired.length} segments, ${changed.length} updated, ${obsolete.length} removed.`);
    return true;
  } finally { await db.runTransaction(async tx => { const snap = await tx.get(lock); if (snap.get('owner') === owner) tx.delete(lock); }); }
}
if (process.argv.includes('--watch')) {
  let running = false, dirty = true, timer;
  const schedule = () => { dirty = true; if (!running) { clearTimeout(timer); timer = setTimeout(run, 1000); } };
  async function run() { if (running || !dirty) return; running = true; dirty = false; try { if (!await sync()) dirty = true; } catch (error) { console.error('Search indexing failed:', error.message); dirty = true; } finally { running = false; if (dirty) timer = setTimeout(run, 10000); } }
  let stopped = false;
  const subscriptions = new Map(), retryTimers = new Set();
  function watch(collection) {
    if (stopped) return;
    const unsubscribe = db.collection(collection).onSnapshot(schedule, error => {
      console.error(`Search watcher failed for ${collection}:`, error.message);
      subscriptions.delete(collection); schedule();
      const retry = setTimeout(() => { retryTimers.delete(retry); watch(collection); }, 10000);
      retryTimers.add(retry);
    });
    subscriptions.set(collection, unsubscribe);
  }
  watch('courses'); watch('videoCaptions'); schedule();
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => { stopped = true; clearTimeout(timer); retryTimers.forEach(clearTimeout); subscriptions.forEach(stop => stop()); process.exit(0); });
} else await sync();
