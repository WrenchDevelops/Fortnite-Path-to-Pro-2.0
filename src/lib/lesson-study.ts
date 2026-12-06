export type StudyBlock =
  | { id: string; type: 'text'; content: string }
  | { id: string; type: 'image'; url: string; alt: string };

export type StudyResource = {
  id: string;
  kind: 'image' | 'link';
  title: string;
  url: string;
};

export type TranscriptCue = { start: number; end: number; text: string };

export type TranscriptPayload =
  | { status: 'ready'; cues: TranscriptCue[] }
  | { status: 'pending' }
  | { status: 'unavailable' };

export type LessonPayload = {
  kind: 'video' | 'text';
  url: string | null;
  body: string | null;
  durationSeconds: number | null;
  gaplessReplayUrl: string | null;
  notes: StudyBlock[];
  resources: StudyResource[];
  transcript: TranscriptPayload;
};

export function isGaplessReplayUrl(value: string) {
  try {
    const replay = new URL(value);
    if (replay.protocol !== 'https:' || replay.hostname !== 'gapless.gg') return false;
    if (/^\/embed\/replay\/[a-z0-9]+\/[0-9a-f-]+$/i.test(replay.pathname)) return replay.search === '' && replay.hash === '';
    return /^\/embed\/fn\/[a-z0-9]+\/tools\/replay-analyzer$/i.test(replay.pathname)
      && replay.searchParams.size === 1
      && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(replay.searchParams.get('job') || '')
      && replay.hash === '';
  } catch {
    return false;
  }
}

export type NoteInline = { type: 'text'; text: string } | { type: 'time'; seconds: number; label: string };

export type NoteNode =
  | { type: 'paragraph'; inlines: NoteInline[] }
  | { type: 'heading'; text: string }
  | { type: 'list'; items: NoteInline[][] }
  | { type: 'image'; url: string; alt: string };

const assetHost = 'assets.fortnitepathtopro.com';

export function assetUrl(value: unknown, prefixes: string[]) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    const allowed = url.protocol === 'https:' && url.hostname === assetHost && prefixes.some((prefix) => url.pathname.startsWith(prefix));
    return allowed ? url.href : null;
  } catch {
    return null;
  }
}

export function safeLink(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.href;
  } catch {
    return null;
  }
}

export function altFromAsset(url: string) {
  try {
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || '');
    const cleaned = name.replace(/\.[a-z0-9]+$/i, '').replace(/^\d+-/, '').replace(/[-_]+/g, ' ').trim();
    return cleaned || 'Lesson diagram';
  } catch {
    return 'Lesson diagram';
  }
}

function linkTitle(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const tail = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '');
    const name = tail.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim();
    return name && name.length < 48 ? name : host;
  } catch {
    return 'Link';
  }
}

export function studyFromLesson(lesson: { textBody?: unknown; blocks?: unknown }) {
  const notes: StudyBlock[] = [];
  if (Array.isArray(lesson.blocks)) {
    for (const block of lesson.blocks) {
      if (!block || typeof block !== 'object') continue;
      const record = block as { id?: unknown; type?: unknown; content?: unknown; url?: unknown };
      const id = typeof record.id === 'string' && record.id ? record.id : `block-${notes.length + 1}`;
      if (record.type === 'image') {
        const url = assetUrl(record.url, ['/content/', '/thumbnails/']);
        if (url) notes.push({ id, type: 'image', url, alt: altFromAsset(url) });
      } else if (record.type === 'text' && typeof record.content === 'string' && record.content.trim()) {
        notes.push({ id, type: 'text', content: record.content.trim().slice(0, 20000) });
      }
    }
  }
  const textBody = typeof lesson.textBody === 'string' ? lesson.textBody.trim() : '';
  const existing = notes.filter((note): note is Extract<StudyBlock, { type: 'text' }> => note.type === 'text').map((note) => note.content.replace(/\s+/g, ' ').trim()).join('\n');
  const normalizedBody = textBody.replace(/\s+/g, ' ').trim();
  if (normalizedBody && !existing.includes(normalizedBody.slice(0, 80))) {
    notes.unshift({ id: 'text-body', type: 'text', content: textBody.slice(0, 20000) });
  }
  return { notes, resources: resourcesFrom(notes) };
}

export function resourcesFrom(notes: StudyBlock[]): StudyResource[] {
  const resources: StudyResource[] = [];
  const seen = new Set<string>();
  for (const note of notes) {
    if (note.type === 'image' && !seen.has(note.url)) {
      seen.add(note.url);
      resources.push({ id: note.id, kind: 'image', title: note.alt, url: note.url });
    }
    if (note.type !== 'text') continue;
    for (const match of note.content.matchAll(/https?:\/\/[^\s<>"')\]]+/g)) {
      const url = safeLink(match[0].replace(/[.,;:!?]+$/, ''));
      if (!url || seen.has(url)) continue;
      seen.add(url);
      resources.push({ id: `link-${resources.length + 1}`, kind: 'link', title: linkTitle(url), url });
    }
  }
  return resources;
}

export function cuesFromCaption(data: unknown): TranscriptPayload {
  if (!data || typeof data !== 'object') return { status: 'unavailable' };
  const record = data as { captionStatus?: unknown; polishedSegments?: unknown };
  if (record.captionStatus === 'queued' || record.captionStatus === 'processing') return { status: 'pending' };
  if (record.captionStatus !== 'ready' || !Array.isArray(record.polishedSegments)) return { status: 'unavailable' };
  const cues: TranscriptCue[] = [];
  for (const segment of record.polishedSegments) {
    if (!segment || typeof segment !== 'object') continue;
    const item = segment as { start?: unknown; end?: unknown; text?: unknown };
    const start = typeof item.start === 'number' ? item.start : Number(item.start);
    const end = typeof item.end === 'number' ? item.end : Number(item.end);
    const text = typeof item.text === 'string' ? item.text.replace(/\s+/g, ' ').trim() : '';
    if (!text || !Number.isFinite(start) || !Number.isFinite(end) || start < 0) continue;
    cues.push({ start, end: Math.max(start, end), text: text.slice(0, 500) });
    if (cues.length >= 4000) break;
  }
  cues.sort((left, right) => left.start - right.start);
  return cues.length ? { status: 'ready', cues } : { status: 'unavailable' };
}

export function payloadFromResponse(value: unknown): LessonPayload | null {
  if (!value || typeof value !== 'object') return null;
  const body = value as Record<string, unknown>;
  if (body.kind !== 'video' && body.kind !== 'text') return null;
  const notes = parseNotes(body.notes);
  const url = assetUrl(body.url, ['/']);
  if (body.kind === 'video' && !url) return null;
  const duration = typeof body.durationSeconds === 'number' && Number.isFinite(body.durationSeconds) ? body.durationSeconds : null;
  const replay = typeof body.gaplessReplayUrl === 'string' ? body.gaplessReplayUrl : '';
  let gaplessReplayUrl: string | null = null;
  if (isGaplessReplayUrl(replay)) gaplessReplayUrl = new URL(replay).href;
  return {
    kind: body.kind,
    url,
    body: typeof body.body === 'string' ? body.body : null,
    durationSeconds: duration,
    gaplessReplayUrl,
    notes,
    resources: parseResources(body.resources, notes),
    transcript: parseTranscript(body.transcript),
  };
}

function parseNotes(value: unknown): StudyBlock[] {
  if (!Array.isArray(value)) return [];
  const notes: StudyBlock[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as { id?: unknown; type?: unknown; content?: unknown; url?: unknown; alt?: unknown };
    const id = typeof record.id === 'string' && record.id ? record.id.slice(0, 120) : `note-${notes.length + 1}`;
    if (record.type === 'text' && typeof record.content === 'string' && record.content.trim()) {
      notes.push({ id, type: 'text', content: record.content.slice(0, 20000) });
    }
    if (record.type === 'image') {
      const url = assetUrl(record.url, ['/content/', '/thumbnails/']);
      if (!url) continue;
      const alt = typeof record.alt === 'string' && record.alt.trim() ? record.alt.trim().slice(0, 180) : altFromAsset(url);
      notes.push({ id, type: 'image', url, alt });
    }
  }
  return notes;
}

function parseResources(value: unknown, notes: StudyBlock[]): StudyResource[] {
  if (!Array.isArray(value)) return resourcesFrom(notes);
  const resources: StudyResource[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as { id?: unknown; kind?: unknown; title?: unknown; url?: unknown };
    const url = record.kind === 'image' ? assetUrl(record.url, ['/content/', '/thumbnails/']) : typeof record.url === 'string' ? safeLink(record.url) : null;
    if (!url || (record.kind !== 'image' && record.kind !== 'link') || seen.has(url)) continue;
    seen.add(url);
    const fallback = record.kind === 'image' ? altFromAsset(url) : linkTitle(url);
    const title = typeof record.title === 'string' && record.title.trim() ? record.title.trim().slice(0, 180) : fallback;
    resources.push({ id: typeof record.id === 'string' && record.id ? record.id.slice(0, 160) : url, kind: record.kind, title, url });
  }
  return resources.length ? resources : resourcesFrom(notes);
}

function parseTranscript(value: unknown): TranscriptPayload {
  if (!value || typeof value !== 'object') return { status: 'unavailable' };
  const record = value as { status?: unknown; cues?: unknown };
  if (record.status === 'pending') return { status: 'pending' };
  if (record.status !== 'ready' || !Array.isArray(record.cues)) return { status: 'unavailable' };
  return cuesFromCaption({ captionStatus: 'ready', polishedSegments: record.cues });
}

export function formatClock(total: number) {
  const seconds = Math.max(0, Math.floor(total));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remain = seconds % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(remain).padStart(2, '0')}`;
  return `${minutes}:${String(remain).padStart(2, '0')}`;
}

export function shortLessonLength(seconds?: number) {
  if (!seconds || seconds <= 0) return '';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

export function noteInlines(text: string): NoteInline[] {
  const inlines: NoteInline[] = [];
  const pattern = /\b(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\b/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    const hasHours = match[3] != null;
    const hours = hasHours ? Number(match[1]) : 0;
    const minutes = hasHours ? Number(match[2]) : Number(match[1]);
    const seconds = hasHours ? Number(match[3]) : Number(match[2]);
    const total = hours * 3600 + minutes * 60 + seconds;
    const precededBySlash = index > 0 && text[index - 1] === '/';
    if (precededBySlash || hours > 5 || minutes > 240 || total > 5 * 3600) continue;
    if (index > last) inlines.push({ type: 'text', text: text.slice(last, index) });
    inlines.push({ type: 'time', seconds: total, label: match[0] });
    last = index + match[0].length;
  }
  if (last < text.length) inlines.push({ type: 'text', text: text.slice(last) });
  return inlines.length ? inlines : [{ type: 'text', text }];
}

function headingLabel(line: string) {
  return line.replace(/['’]+/g, '').replace(/:\s*$/, '').trim();
}

function headingKind(line: string): 'concepts' | 'body' | null {
  if (/^video resume\s*['’]?\s*:?\s*$/i.test(line)) return 'concepts';
  if (/^notes\s*:?\s*$/i.test(line)) return 'concepts';
  if (/^(text resume|routine explained)\s*['’]?\s*:?\s*$/i.test(line)) return 'body';
  return null;
}

export function noteDocument(blocks: StudyBlock[]): NoteNode[] {
  const nodes: NoteNode[] = [];
  for (const block of blocks) {
    if (block.type === 'image') {
      nodes.push({ type: 'image', url: block.url, alt: block.alt });
      continue;
    }
    const lines = block.content.replace(/\r\n/g, '\n').split('\n');
    let list: string[] | null = null;
    let gathering = false;
    const flushList = () => {
      if (!list?.length) {
        list = null;
        return;
      }
      nodes.push({ type: 'list', items: list.map((item) => noteInlines(item)) });
      list = null;
    };
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        flushList();
        continue;
      }
      const kind = headingKind(line);
      if (kind) {
        flushList();
        gathering = kind === 'concepts';
        nodes.push({ type: 'heading', text: headingLabel(line) });
        continue;
      }
      const bullet = line.match(/^(?:[●•▪‣]|\-|\*)\s+(.*)$/);
      if (bullet?.[1]) {
        list = list ?? [];
        list.push(bullet[1].trim());
        continue;
      }
      if (gathering && line.length <= 160) {
        list = list ?? [];
        list.push(line);
        continue;
      }
      flushList();
      gathering = false;
      nodes.push({ type: 'paragraph', inlines: noteInlines(line) });
    }
    flushList();
  }
  return nodes;
}

function inlineText(inline: NoteInline) {
  return inline.type === 'text' ? inline.text : inline.label;
}

export function lessonOverview(blocks: StudyBlock[]) {
  const nodes = noteDocument(blocks);
  let lead = '';
  const concepts: string[] = [];
  let mode: 'lead' | 'concepts' | 'body' = 'lead';
  for (const node of nodes) {
    if (node.type === 'heading') {
      mode = /^video resume$|^notes$/i.test(node.text) ? 'concepts' : 'body';
      continue;
    }
    if (mode === 'lead' && node.type === 'paragraph' && !lead) {
      lead = node.inlines.map(inlineText).join('').trim();
      continue;
    }
    if (mode === 'lead' && node.type === 'list') {
      for (const item of node.items) concepts.push(item.map(inlineText).join('').trim());
      continue;
    }
    if (mode !== 'concepts') continue;
    if (node.type === 'list') {
      for (const item of node.items) concepts.push(item.map(inlineText).join('').trim());
    } else if (node.type === 'paragraph') {
      const text = node.inlines.map(inlineText).join('').trim();
      if (text && text.length <= 140) concepts.push(text);
    }
  }
  if (!concepts.length) {
    for (const node of nodes) {
      if (node.type !== 'list') continue;
      for (const item of node.items) concepts.push(item.map(inlineText).join('').trim());
    }
  }
  return { lead, concepts: concepts.filter(Boolean).slice(0, 10) };
}

function sentenceCase(value: string) {
  const trimmed = value.trim().replace(/[.!?]+$/, '');
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/** Split a raw concept line into a short title and supporting detail for Overview takeaways. */
export function conceptTakeaway(concept: string): { title: string; detail: string } {
  const text = concept.replace(/\s+/g, ' ').trim();
  if (!text) return { title: '', detail: '' };

  const titled = text.match(/^(.{3,64}?)\s*[:—–]\s+(.+)$/);
  if (titled) return { title: sentenceCase(titled[1]), detail: titled[2].trim() };

  const stripped = text.replace(/^(you want to|you should|you need to|you can|make sure (?:to|you)|remember to|try to)\s+/i, '');
  const thenSplit = stripped.match(/^(.{12,56}?)\s+(?:and then|then|, then)\s+(.+)$/i);
  if (thenSplit) return { title: sentenceCase(thenSplit[1]), detail: sentenceCase(thenSplit[2]) };

  const ifSplit = stripped.match(/^(if\s.{10,72}?)\s+((?:you can|you should|hold|place|go|peek|edit)\b[\s\S]*)$/i);
  if (ifSplit) return { title: sentenceCase(ifSplit[1]), detail: sentenceCase(ifSplit[2]) };

  if (stripped.length <= 64) {
    const title = sentenceCase(stripped);
    return { title, detail: title.toLowerCase() === text.toLowerCase().replace(/[.!?]+$/, '') ? '' : text };
  }

  const cut = stripped.slice(0, 52);
  const at = cut.lastIndexOf(' ');
  const title = sentenceCase(at > 18 ? cut.slice(0, at) : cut);
  return { title, detail: text };
}

export function activeCueIndex(cues: TranscriptCue[], time: number) {
  let index = -1;
  for (let cursor = 0; cursor < cues.length; cursor += 1) {
    if (cues[cursor].start <= time + 0.08) index = cursor;
    else break;
  }
  if (index >= 0 && time > cues[index].end + 1.25) return -1;
  return index;
}

export type TranscriptParagraph = TranscriptCue & { cueIndexes: number[] };

/** Merge short caption fragments into readable transcript paragraphs without losing seekable starts. */
export function groupTranscriptCues(cues: TranscriptCue[]): TranscriptParagraph[] {
  const groups: TranscriptParagraph[] = [];
  let current: TranscriptParagraph | null = null;
  for (const [index, cue] of cues.entries()) {
    const previous = current?.cueIndexes.at(-1) != null ? cues[current.cueIndexes.at(-1) as number] : null;
    const gap = previous ? cue.start - previous.end : 0;
    const shouldBreak = Boolean(current && (
      gap > 2.2 ||
      current.text.length >= 220 ||
      current.cueIndexes.length >= 4 ||
      /[.!?]["'’)]?$/.test(current.text)
    ));
    if (shouldBreak) {
      groups.push(current as TranscriptParagraph);
      current = null;
    }
    if (!current) {
      current = { ...cue, cueIndexes: [index] };
      continue;
    }
    current.end = cue.end;
    current.text = `${current.text.replace(/[\s—-]+$/, '')} ${cue.text.trim()}`.replace(/\s+/g, ' ').trim();
    current.cueIndexes.push(index);
  }
  if (current) groups.push(current);
  return groups;
}

export function cuesToVtt(cues: TranscriptCue[]) {
  const stamp = (value: number) => {
    const ms = Math.max(0, Math.round(value * 1000));
    const hours = Math.floor(ms / 3_600_000);
    const minutes = Math.floor((ms % 3_600_000) / 60_000);
    const seconds = Math.floor((ms % 60_000) / 1000);
    const milli = ms % 1000;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
  };
  const body = cues.map((cue, index) => `${index + 1}\n${stamp(cue.start)} --> ${stamp(Math.max(cue.end, cue.start + 0.2))}\n${cue.text}\n`).join('\n');
  return `WEBVTT\n\n${body}`;
}
