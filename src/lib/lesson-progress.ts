import { arrayRemove, arrayUnion, deleteField, doc, getFirestore, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseWebApp } from './firebase-client';

export type LessonPlayback = { position: number; duration: number; updatedAt: number };

export type PersonalNote = {
  id: string;
  lessonId: string;
  body: string;
  timestamp: number | null;
  updatedAt: number;
};

export type CourseProgress = {
  completedLessonIds: string[];
  bookmarkedLessonIds: string[];
  lastLessonId: string | null;
  playback: Record<string, LessonPlayback>;
  notes: PersonalNote[];
};

const idPattern = /^[A-Za-z0-9_-]{1,120}$/;

export function emptyProgress(): CourseProgress {
  return { completedLessonIds: [], bookmarkedLessonIds: [], lastLessonId: null, playback: {}, notes: [] };
}

export function parseProgress(data: unknown): CourseProgress {
  if (!data || typeof data !== 'object') return emptyProgress();
  const record = data as Record<string, unknown>;
  const completedLessonIds = Array.isArray(record.completedLessons)
    ? record.completedLessons.filter((id): id is string => typeof id === 'string' && idPattern.test(id))
    : [];
  const lastLessonId = typeof record.lastLessonId === 'string' && idPattern.test(record.lastLessonId) ? record.lastLessonId : null;
  const playback: CourseProgress['playback'] = {};
  if (record.playback && typeof record.playback === 'object') {
    for (const [id, value] of Object.entries(record.playback as Record<string, unknown>)) {
      if (!idPattern.test(id) || !value || typeof value !== 'object') continue;
      const item = value as { position?: unknown; duration?: unknown; updatedAt?: unknown };
      const position = typeof item.position === 'number' ? item.position : Number(item.position);
      const duration = typeof item.duration === 'number' ? item.duration : Number(item.duration);
      const updatedAt = typeof item.updatedAt === 'number' ? item.updatedAt : Number(item.updatedAt);
      if (!Number.isFinite(position) || position < 0 || position > 60 * 60 * 8) continue;
      playback[id] = {
        position,
        duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
        updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
      };
    }
  }
  const bookmarkedLessonIds = new Set<string>();
  if (Array.isArray(record.bookmarkedLessons)) {
    for (const id of record.bookmarkedLessons) {
      if (typeof id === 'string' && idPattern.test(id)) bookmarkedLessonIds.add(id);
    }
  }
  if (record.bookmarks && typeof record.bookmarks === 'object') {
    for (const [id, value] of Object.entries(record.bookmarks as Record<string, unknown>)) {
      if (!idPattern.test(id)) continue;
      if (value === true || (Array.isArray(value) && value.length > 0)) bookmarkedLessonIds.add(id);
    }
  }
  const notes: PersonalNote[] = [];
  if (record.notes && typeof record.notes === 'object') {
    for (const [id, value] of Object.entries(record.notes as Record<string, unknown>)) {
      if (!idPattern.test(id) || !value || typeof value !== 'object') continue;
      const item = value as { lessonId?: unknown; body?: unknown; timestamp?: unknown; updatedAt?: unknown };
      const lessonId = typeof item.lessonId === 'string' ? item.lessonId : '';
      const body = typeof item.body === 'string' ? item.body.trim() : '';
      if (!idPattern.test(lessonId) || !body) continue;
      const timestamp = typeof item.timestamp === 'number' && Number.isFinite(item.timestamp) && item.timestamp >= 0 ? item.timestamp : null;
      const updatedAt = typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : 0;
      notes.push({ id, lessonId, body: body.slice(0, 4000), timestamp, updatedAt });
    }
  }
  notes.sort((left, right) => right.updatedAt - left.updatedAt);
  return { completedLessonIds, bookmarkedLessonIds: [...bookmarkedLessonIds], lastLessonId, playback, notes };
}

function progressRef(uid: string, courseId: string) {
  return doc(getFirestore(getFirebaseWebApp()), 'users', uid, 'course_progress', courseId);
}

export function watchCourseProgress(uid: string, courseId: string, onProgress: (progress: CourseProgress) => void) {
  return onSnapshot(progressRef(uid, courseId), (snapshot) => onProgress(parseProgress(snapshot.data())), () => onProgress(emptyProgress()));
}

export async function savePlayback(uid: string, courseId: string, lessonId: string, position: number, duration: number) {
  if (!idPattern.test(lessonId) || !Number.isFinite(position) || position < 0) return;
  await setDoc(progressRef(uid, courseId), {
    courseId,
    lastLessonId: lessonId,
    playback: {
      [lessonId]: {
        position: Math.round(position * 10) / 10,
        duration: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 0,
        updatedAt: Date.now(),
      },
    },
  }, { merge: true });
}

export async function rememberLesson(uid: string, courseId: string, lessonId: string) {
  if (!idPattern.test(lessonId)) return;
  await setDoc(progressRef(uid, courseId), { courseId, lastLessonId: lessonId }, { merge: true });
}

export async function setLessonCompleted(uid: string, courseId: string, lessonId: string, completed: boolean) {
  if (!idPattern.test(lessonId)) return;
  await setDoc(progressRef(uid, courseId), {
    courseId,
    completedLessons: completed ? arrayUnion(lessonId) : arrayRemove(lessonId),
  }, { merge: true });
}

export async function setLessonBookmarked(uid: string, courseId: string, lessonId: string, bookmarked: boolean) {
  if (!idPattern.test(lessonId)) return;
  await setDoc(progressRef(uid, courseId), {
    courseId,
    bookmarkedLessons: bookmarked ? arrayUnion(lessonId) : arrayRemove(lessonId),
  }, { merge: true });
}

export async function savePersonalNote(uid: string, courseId: string, note: PersonalNote) {
  if (!idPattern.test(note.id) || !idPattern.test(note.lessonId)) return;
  const body = note.body.trim().slice(0, 4000);
  if (!body) return;
  await setDoc(progressRef(uid, courseId), {
    notes: {
      [note.id]: {
        lessonId: note.lessonId,
        body,
        timestamp: note.timestamp,
        updatedAt: note.updatedAt,
      },
    },
  }, { merge: true });
}

export async function deletePersonalNote(uid: string, courseId: string, noteId: string) {
  if (!idPattern.test(noteId)) return;
  await updateDoc(progressRef(uid, courseId), { [`notes.${noteId}`]: deleteField() });
}
