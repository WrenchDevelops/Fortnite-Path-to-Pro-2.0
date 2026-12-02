import 'server-only';
import { userFromRequest } from '../../account/server';
import { hasCourseAccess } from '../../masterclass-access';
import { getMasterclass, readCourseAccess } from '../../masterclasses-server';
import { masterclasses, type Masterclass } from '../../masterclasses';
import { masterclassArtworkForSearch } from '../masterclass-artwork';
import { indexMatches, lexicalScore, words } from '../semantic';
import type { ProviderResult, SearchHit } from '../types';

const MASTERCLASS_RESULT_LIMIT = 5;
const RELEVANCE_FLOOR = .46;

function stamp(seconds: number) { const n = Math.floor(seconds); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }
function image(course: Masterclass) { return masterclassArtworkForSearch(course.slug) || course.artwork || null; }
type Ranked = { score: number; accessible: boolean; lesson: boolean; hit: SearchHit };
function courseHit(course: Masterclass): SearchHit {
  return { id: `masterclass:${course.slug}`, category: 'masterclass', title: course.title, href: `/${course.slug}`, image: image(course), images: [], detail: course.difficulty, actions: [] };
}
function ownership(accessible: boolean) { return accessible ? 'Owned' : 'Purchase to unlock'; }
function detailLine(accessible: boolean, reason: string, courseTitle: string, time: number | null) {
  const when = time !== null ? ` · ${stamp(time)}` : '';
  return `${ownership(accessible)}${when} · ${reason} · ${courseTitle}`;
}
function collapseLessons(items: Ranked[]) {
  const seen = new Map<string, Ranked>();
  for (const item of items) {
    if (!item.lesson) {
      seen.set(item.hit.id, item);
      continue;
    }
    const key = `${item.hit.id.split(':').slice(0, 2).join(':')}:${item.hit.title.trim().toLowerCase()}`;
    const previous = seen.get(key);
    if (!previous || item.score > previous.score) seen.set(key, item);
  }
  return [...seen.values()].sort((a, b) => Math.round(b.score * 20) - Math.round(a.score * 20) || Number(b.accessible) - Number(a.accessible) || Number(b.lesson) - Number(a.lesson) || b.score - a.score || a.hit.id.localeCompare(b.hit.id));
}
function keepByRelevance(items: Ranked[]) {
  if (!items.length) return items;
  const collapsed = collapseLessons(items);
  const top = collapsed[0].score;
  const floor = Math.max(RELEVANCE_FLOOR, top * .7);
  return collapsed.filter(item => item.score >= floor).slice(0, MASTERCLASS_RESULT_LIMIT);
}

export async function searchMasterclasses(request: Request, text: string, limit: number, cursor: string): Promise<ProviderResult> {
  try {
    const [courses, user] = await Promise.all([Promise.all(masterclasses.map(getMasterclass)), userFromRequest(request)]);
    const access = new Map(await Promise.all(courses.map(async course => {
      if (!user) return [course.slug, false] as const;
      try { return [course.slug, hasCourseAccess((await readCourseAccess(user.uid, course.slug)).state)] as const; } catch { return [course.slug, false] as const; }
    })));
    const needle = text.trim().toLowerCase();
    const terms = words(needle);
    const ranked = new Map<string, Ranked>();
    const courseNoun = { singular: 'masterclass', plural: 'masterclasses' };
    const lessonNoun = { singular: 'lesson', plural: 'lessons' };

    if (!needle) {
      for (const course of courses) {
        const hit = courseHit(course);
        ranked.set(hit.id, { score: 1, accessible: access.get(course.slug) === true, lesson: false, hit });
      }
      const matches = [...ranked.values()];
      const offset = /^mc:\d+$/.test(cursor) ? Math.min(Number(cursor.slice(3)), matches.length) : 0;
      const hits = matches.slice(offset, offset + Math.min(limit, MASTERCLASS_RESULT_LIMIT)).map(item => item.hit);
      return { available: true, unavailable: null, error: null, hits, total: matches.length, nextCursor: offset + hits.length < matches.length ? `mc:${offset + hits.length}` : null, noun: courseNoun };
    }

    const focusedCourse = courses.find(course => course.slug === needle || course.title.toLowerCase() === needle || course.title.toLowerCase().startsWith(`${needle} `));
    for (const course of courses) {
      const titleScore = lexicalScore(terms, course.title);
      if (titleScore < .8 && !course.title.toLowerCase().includes(needle)) continue;
      const hit = courseHit(course);
      const score = focusedCourse?.slug === course.slug ? 1.35 : titleScore >= .8 ? titleScore : .5;
      ranked.set(hit.id, { score, accessible: access.get(course.slug) === true, lesson: false, hit });
    }

    for (const course of courses) {
      if (focusedCourse && course.slug !== focusedCourse.slug) continue;
      for (const lesson of course.lessons) {
        const titleScore = Math.max(
          lexicalScore(terms, lesson.title),
          ...terms.map(term => (lesson.title.toLowerCase().includes(term) ? .7 : lexicalScore([term], lesson.title) * .9)),
        );
        // Section labels like "Beginner (Deckzee)" should not dominate a course-name query.
        const sectionOnly = titleScore < .6 && terms.some(term => (lesson.section || '').toLowerCase().includes(term));
        if (titleScore < .6 || sectionOnly) continue;
        const accessible = lesson.preview === true || access.get(course.slug) === true;
        const id = `masterclass:${course.slug}:${lesson.id}`;
        const score = .55 + titleScore * .4;
        const existing = ranked.get(id);
        if (existing && existing.score >= score) continue;
        const href = accessible ? `/learn/${course.slug}/${encodeURIComponent(lesson.id)}` : `/${course.slug}`;
        ranked.set(id, {
          score,
          accessible,
          lesson: true,
          hit: {
            id,
            category: 'masterclass',
            title: lesson.title,
            href,
            image: image(course),
            images: [],
            detail: detailLine(accessible, 'Matches your search in the lesson title', course.title, null),
            actions: [],
          },
        });
      }
    }

    let indexError = false;
    try {
      const result = await indexMatches(text);
      indexError = result.degraded;
      for (const match of result.matches) {
        if (focusedCourse && match.slug !== focusedCourse.slug) continue;
        const course = courses.find(item => item.slug === match.slug);
        if (!course) continue;
        const lesson = match.lessonId ? course.lessons.find(item => item.id === match.lessonId) : null;
        if (match.lessonId && !lesson) continue;
        const accessible = lesson?.preview === true || access.get(course.slug) === true;
        const id = lesson ? `masterclass:${course.slug}:${lesson.id}` : `masterclass:${course.slug}`;
        const existing = ranked.get(id);
        if (existing && existing.score >= match.score) continue;
        if (!lesson) {
          ranked.set(id, { score: match.score, accessible, lesson: false, hit: courseHit(course) });
          continue;
        }
        const titleScore = lexicalScore(terms, `${lesson.title} ${lesson.section || ''}`);
        const reason = titleScore >= .6 ? 'Matches your search in the lesson title' : match.reason;
        const topicalLesson = /edit|peek|peak|angle|position|tip/i.test(lesson.title);
        const score = match.score + (match.reason.includes('fighting angles') && topicalLesson ? .16 : 0) + (/edit|peek|angle/i.test(lesson.title) ? .06 : 0) + (titleScore >= .6 ? .08 : 0);
        const time = match.timestamp;
        const href = accessible ? `/learn/${course.slug}/${encodeURIComponent(lesson.id)}${time !== null ? `?t=${Math.floor(time)}` : ''}` : `/${course.slug}`;
        ranked.set(id, {
          score,
          accessible,
          lesson: true,
          hit: {
            id,
            category: 'masterclass',
            title: lesson.title,
            href,
            image: image(course),
            images: [],
            detail: detailLine(accessible, reason, course.title, time),
            actions: [],
          },
        });
      }
    } catch (error) {
      indexError = true;
      console.error('Masterclass index search failed', error instanceof Error ? error.message : 'Unknown error');
    }

    const sorted = [...ranked.values()].sort((a, b) => Math.round(b.score * 20) - Math.round(a.score * 20) || Number(b.accessible) - Number(a.accessible) || Number(b.lesson) - Number(a.lesson) || b.score - a.score || a.hit.id.localeCompare(b.hit.id));
    const matches = keepByRelevance(sorted);
    const offset = /^mc:\d+$/.test(cursor) ? Math.min(Number(cursor.slice(3)), matches.length) : 0;
    const pageSize = Math.min(limit, MASTERCLASS_RESULT_LIMIT);
    const hits = matches.slice(offset, offset + pageSize).map(item => item.hit);
    return {
      available: true,
      unavailable: null,
      error: indexError ? 'Some lesson results are unavailable right now.' : null,
      hits,
      total: matches.length,
      nextCursor: offset + hits.length < matches.length ? `mc:${offset + hits.length}` : null,
      noun: matches.some(item => item.lesson) ? lessonNoun : courseNoun, // "5 lessons" when returning lesson hits
    };
  } catch (error) {
    console.error('Masterclass search failed', error instanceof Error ? error.message : 'Unknown error');
    return { available: true, unavailable: null, error: 'Masterclass search is unavailable right now.', hits: [], total: null, nextCursor: null };
  }
}
