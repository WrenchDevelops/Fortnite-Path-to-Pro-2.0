'use client';

import { createPortal } from 'react-dom';
import {
  BookOpen,
  Captions,
  Check,
  ExternalLink,
  FileText,
  Gamepad2,
  Image as ImageIcon,
  Link2,
  ListChecks,
  Maximize2,
  Minimize2,
  NotebookPen,
  Paperclip,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import type { PersonalNote } from '../../lib/lesson-progress';
import {
  activeCueIndex,
  conceptTakeaway,
  formatClock,
  groupTranscriptCues,
  lessonOverview,
  noteDocument,
  noteInlines,
  type LessonPayload,
  type NoteInline,
  type TranscriptParagraph,
} from '../../lib/lesson-study';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Choice';
import { SearchInput } from '../ui/Input';
import { Textarea } from '../ui/Textarea';

const tabs = [
  ['overview', 'Overview', ListChecks],
  ['notes', 'Lesson Notes', BookOpen],
  ['transcript', 'Transcript', Captions],
  ['mine', 'My Notes', NotebookPen],
  ['resources', 'Resources', Paperclip],
] as const;

type TabId = (typeof tabs)[number][0];

export function StudyPanels({
  payload, time, signedIn, notes, saving, noteError, onSeek, onSignIn, onSaveNote, onDeleteNote, tabTarget,
}: {
  tabTarget: HTMLElement | null;
  payload: LessonPayload;
  time: number;
  signedIn: boolean;
  notes: PersonalNote[];
  saving: boolean;
  noteError: string;
  onSeek: (seconds: number) => void;
  onSignIn: () => void;
  onSaveNote: (body: string, timestamp: number | null, id?: string) => Promise<void>;
  onDeleteNote: (id: string) => void;
}) {
  const [tab, setTab] = useState<TabId>('overview');
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });
  const seek = payload.kind === 'video' ? onSeek : undefined;

  function syncIndicator() {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('.learn-tab[aria-selected="true"]');
    if (!list || !active) return;
    setIndicator({ left: active.offsetLeft, width: active.offsetWidth, ready: true });
  }

  useLayoutEffect(() => {
    syncIndicator();
  }, [tab, tabTarget]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => syncIndicator());
    observer.observe(list);
    for (const button of list.querySelectorAll('.learn-tab')) observer.observe(button);
    return () => observer.disconnect();
  }, [tabTarget]);

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const order = tabs.map(([id]) => id);
    const index = order.indexOf(tab);
    const nextIndex = event.key === 'ArrowRight' ? index + 1 : event.key === 'ArrowLeft' ? index - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? order.length - 1 : -1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const next = order[(nextIndex + order.length) % order.length];
    setTab(next);
    requestAnimationFrame(() => document.getElementById(`learn-tab-${next}`)?.focus());
  }

  const tabList = (
    <div
      ref={listRef}
      className="learn-tabs"
      role="tablist"
      aria-label="Lesson"
      onKeyDown={move}
      style={{ '--tab-index': tabs.findIndex(([id]) => id === tab) } as CSSProperties}
    >
      {tabs.map(([id, label, Icon]) => (
        <button
          key={id}
          className="learn-tab"
          id={`learn-tab-${id}`}
          type="button"
          role="tab"
          aria-selected={tab === id}
          aria-controls={`learn-panel-${id}`}
          tabIndex={tab === id ? 0 : -1}
          onClick={() => setTab(id)}
        >
          <Icon className="icon icon--small" aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
      <span
        className={indicator.ready ? 'learn-tabs__indicator is-ready' : 'learn-tabs__indicator'}
        aria-hidden="true"
        style={{ transform: `translateX(${indicator.left}px)`, inlineSize: indicator.width }}
      />
    </div>
  );

  return (
    <div className="learn-study">
      {tabTarget ? createPortal(tabList, tabTarget) : tabList}
      <div className="learn-panel" role="tabpanel" id={`learn-panel-${tab}`} aria-labelledby={`learn-tab-${tab}`} tabIndex={0} key={tab}>
        {tab === 'overview' && <Overview notes={payload.notes} onSeek={seek} />}
        {tab === 'notes' && <LessonNotes notes={payload.notes} onSeek={seek} />}
        {tab === 'transcript' && <Transcript kind={payload.kind} transcript={payload.transcript} time={time} onSeek={onSeek} />}
        {tab === 'mine' && <MyNotes notes={notes} signedIn={signedIn} saving={saving} noteError={noteError} video={payload.kind === 'video'} currentTime={() => time} onSeek={onSeek} onSignIn={onSignIn} onSave={onSaveNote} onDelete={onDeleteNote} />}
        {tab === 'resources' && <Resources resources={payload.resources} />}
      </div>
    </div>
  );
}

function Inlines({ inlines, onSeek }: { inlines: NoteInline[]; onSeek?: (seconds: number) => void }) {
  return inlines.map((inline, index) => inline.type === 'text' ? <span key={index}>{inline.text}</span> : (
    <button key={index} className="learn-stamp" type="button" disabled={!onSeek} onClick={() => onSeek?.(inline.seconds)}>{inline.label}</button>
  ));
}

function Overview({ notes, onSeek }: { notes: LessonPayload['notes']; onSeek?: (seconds: number) => void }) {
  const overview = lessonOverview(notes);
  if (!overview.lead && overview.concepts.length === 0) {
    return <p className="learn-copy">{notes.some((note) => note.type === 'image') ? 'This lesson includes a diagram in Lesson Notes.' : 'No overview has been published for this lesson.'}</p>;
  }
  return (
    <div className="learn-overview">
      {overview.lead && (
        <p className="learn-lead"><Inlines inlines={noteInlines(overview.lead)} onSeek={onSeek} /></p>
      )}
      {overview.concepts.length > 0 && (
        <section className="learn-takeaways" aria-labelledby="learn-takeaways-heading">
          <div className="learn-section-head">
            <h3 id="learn-takeaways-heading">Key concepts</h3>
            <p>{`${overview.concepts.length} ${overview.concepts.length === 1 ? 'takeaway' : 'takeaways'}`}</p>
          </div>
          <ol className="learn-takeaways__list">
            {overview.concepts.map((concept, index) => {
              const takeaway = conceptTakeaway(concept);
              return (
                <li className="learn-takeaway" key={concept} style={{ '--takeaway-i': index } as CSSProperties}>
                  <span className="learn-takeaway__index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <div className="learn-takeaway__body">
                    <h4>{takeaway.title || concept}</h4>
                    {takeaway.detail ? <p><Inlines inlines={noteInlines(takeaway.detail)} onSeek={onSeek} /></p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

export function LessonNotes({ notes, onSeek }: { notes: LessonPayload['notes']; onSeek?: (seconds: number) => void }) {
  const nodes = noteDocument(notes);
  if (!nodes.length) return <p className="learn-copy">No lesson notes have been published yet.</p>;
  const firstParagraph = nodes.findIndex((node) => node.type === 'paragraph');
  return (
    <article className="learn-doc">
      {nodes.map((node, index) => {
        if (node.type === 'heading') return <h3 key={index}>{node.text}</h3>;
        if (node.type === 'paragraph') return <p key={index} className={index === firstParagraph ? 'learn-doc__lead' : undefined}><Inlines inlines={node.inlines} onSeek={onSeek} /></p>;
        if (node.type === 'image') return <StudyImage key={index} url={node.url} alt={node.alt} />;
        return <ul className="learn-callout" key={index}>{node.items.map((item, itemIndex) => <li key={itemIndex}><Inlines inlines={item} onSeek={onSeek} /></li>)}</ul>;
      })}
    </article>
  );
}

/** Compact version of the redesigned study content for the fullscreen player. */
export function FocusStudyPanel({ payload, onSeek }: { payload: LessonPayload; onSeek?: (seconds: number) => void }) {
  const [tab, setTab] = useState<'overview' | 'notes' | 'gapless'>('overview');
  const [gaplessOpened, setGaplessOpened] = useState(false);
  const [gaplessView, setGaplessView] = useState<'replay' | 'tools'>('replay');
  const [toolsOpened, setToolsOpened] = useState(false);
  const tabs = [
    ['overview', 'Overview', ListChecks],
    ['notes', 'Lesson Notes', BookOpen],
    ['gapless', 'GAPLESS', Gamepad2],
  ] as const;

  function move(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const order = tabs.map(([id]) => id);
    const index = order.indexOf(tab);
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? order.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length;
    const next = order[nextIndex];
    setTab(next);
    if (next === 'gapless') setGaplessOpened(true);
    requestAnimationFrame(() => document.getElementById(`learn-focus-tab-${next}`)?.focus());
  }

  return (
    <div className="learn-focus-study">
      <div className="learn-focus-study__tabs" role="tablist" aria-label="Lesson Details" onKeyDown={move}>
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            className="learn-focus-study__tab"
            id={`learn-focus-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`learn-focus-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => {
              setTab(id);
              if (id === 'gapless') setGaplessOpened(true);
            }}
          >
            <Icon className="icon icon--small" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="learn-focus-study__content">
        <div className="learn-focus-study__panel" role="tabpanel" id="learn-focus-panel-overview" aria-labelledby="learn-focus-tab-overview" tabIndex={0} hidden={tab !== 'overview'}>
          <Overview notes={payload.notes} onSeek={onSeek} />
        </div>
        <div className="learn-focus-study__panel" role="tabpanel" id="learn-focus-panel-notes" aria-labelledby="learn-focus-tab-notes" tabIndex={0} hidden={tab !== 'notes'}>
          <LessonNotes notes={payload.notes} onSeek={onSeek} />
        </div>
        <div className="learn-focus-study__panel learn-focus-study__panel--gapless" role="tabpanel" id="learn-focus-panel-gapless" aria-labelledby="learn-focus-tab-gapless" tabIndex={0} hidden={tab !== 'gapless'}>
          <div className="learn-gapless-tabs" role="tablist" aria-label="GAPLESS tools">
            <button type="button" role="tab" aria-selected={gaplessView === 'replay'} onClick={() => setGaplessView('replay')}>Lesson replay</button>
            <button type="button" role="tab" aria-selected={gaplessView === 'tools'} onClick={() => { setGaplessView('tools'); setToolsOpened(true); }}>Training tools</button>
          </div>
          <div role="tabpanel" hidden={gaplessView !== 'replay'}>
            {gaplessOpened && payload.gaplessReplayUrl && <iframe
              className="learn-gapless-replay"
              src={payload.gaplessReplayUrl}
              title="Fortnite replay by GAPLESS"
              width="100%"
              height="560"
              style={{ border: 0, borderRadius: 12, aspectRatio: '16 / 9', height: 'auto' }}
              loading="lazy"
              allow="fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin"
            />}
          </div>
          <div role="tabpanel" hidden={gaplessView !== 'tools'}>
            {toolsOpened && <iframe
              className="learn-gapless-embed"
              src="https://gapless.gg/embed/fn/76ecfa554107e9c30b4451d7"
              title="Fortnite training by GAPLESS"
              width="100%"
              height="860"
              style={{ border: 0, borderRadius: 12 }}
              loading="lazy"
              allow="fullscreen; clipboard-write"
              allowFullScreen
              referrerPolicy="strict-origin"
            />}
          </div>
        </div>
      </div>
    </div>
  );
}

function StudyImage({ url, alt }: { url: string; alt: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <figure className={expanded ? 'learn-figure is-expanded' : 'learn-figure'}>
      <button type="button" className="learn-figure__toggle" aria-label={expanded ? 'Reduce image' : 'Expand image'} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <img src={url} alt={alt} loading="lazy" decoding="async" />
        <span aria-hidden="true">{expanded ? <Minimize2 className="icon icon--small" /> : <Maximize2 className="icon icon--small" />}</span>
      </button>
      {alt && alt !== 'Lesson diagram' && <figcaption>{alt}</figcaption>}
    </figure>
  );
}

function Transcript({ kind, transcript, time, onSeek }: { kind: LessonPayload['kind']; transcript: LessonPayload['transcript']; time: number; onSeek: (seconds: number) => void }) {
  const [query, setQuery] = useState('');
  const [follow, setFollow] = useState(true);
  const auto = useRef(false);
  const activeRef = useRef<HTMLButtonElement>(null);
  if (kind === 'text') return <p className="learn-copy">This lesson doesn’t include a spoken transcript.</p>;
  if (transcript.status === 'pending') return <p className="learn-copy">The transcript for this lesson is still being prepared.</p>;
  if (transcript.status !== 'ready') return <p className="learn-copy">A transcript hasn’t been published for this lesson yet.</p>;
  const needle = query.trim().toLowerCase();
  const paragraphs = groupTranscriptCues(transcript.cues);
  const visible = needle ? paragraphs.filter((paragraph) => paragraph.text.toLowerCase().includes(needle)) : paragraphs;
  const active = activeCueIndex(transcript.cues, time);
  return (
    <TranscriptList
      paragraphs={visible}
      active={active}
      query={query}
      follow={follow && !needle}
      auto={auto}
      activeRef={activeRef}
      onQuery={setQuery}
      onFollow={() => setFollow(true)}
      onPause={() => { if (!auto.current) setFollow(false); }}
      onSeek={(seconds) => { setFollow(true); onSeek(seconds); }}
    />
  );
}

function TranscriptList({
  paragraphs, active, query, follow, auto, activeRef, onQuery, onFollow, onPause, onSeek,
}: {
  paragraphs: TranscriptParagraph[];
  active: number;
  query: string;
  follow: boolean;
  auto: RefObject<boolean>;
  activeRef: RefObject<HTMLButtonElement | null>;
  onQuery: (value: string) => void;
  onFollow: () => void;
  onPause: () => void;
  onSeek: (seconds: number) => void;
}) {
  useEffect(() => {
    if (!follow || !activeRef.current) return;
    auto.current = true;
    activeRef.current.scrollIntoView({ block: 'nearest' });
    const frame = requestAnimationFrame(() => { auto.current = false; });
    return () => cancelAnimationFrame(frame);
  }, [active, activeRef, auto, follow]);

  return (
    <div className="learn-transcript">
      <div className="learn-search">
        <SearchInput label="Search transcript" value={query} placeholder="Find a word or phrase" onChange={(event) => onQuery(event.target.value)} />
        <p className="learn-search__count">{query.trim() ? `${paragraphs.length} ${paragraphs.length === 1 ? 'match' : 'matches'}` : `${paragraphs.length} paragraphs`}</p>
      </div>
      {paragraphs.length === 0 ? <p className="learn-copy">No transcript paragraphs match that search.</p> : (
        <ol className="learn-cues" onScroll={onPause}>
          {paragraphs.map((paragraph) => {
            const current = paragraph.cueIndexes.includes(active);
            return (
              <li key={`${paragraph.start}-${paragraph.text}`}>
                <button ref={current ? activeRef : undefined} className={current ? 'learn-cue is-active' : 'learn-cue'} type="button" aria-current={current ? 'true' : undefined} onClick={() => onSeek(paragraph.start)}>
                  <span>{formatClock(paragraph.start)}</span>
                  <span>{highlight(paragraph.text, query)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {!follow && !query.trim() && <div className="learn-follow"><Button variant="secondary" size="small" type="button" onClick={onFollow}>Follow the video</Button></div>}
    </div>
  );
}

function highlight(text: string, query: string) {
  const needle = query.trim();
  if (needle.length < 1) return text;
  const lower = text.toLowerCase();
  const target = needle.toLowerCase();
  const parts: ReactNode[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const at = lower.indexOf(target, cursor);
    if (at < 0) {
      parts.push(text.slice(cursor));
      break;
    }
    if (at > cursor) parts.push(text.slice(cursor, at));
    parts.push(<mark key={at}>{text.slice(at, at + needle.length)}</mark>);
    cursor = at + needle.length;
  }
  return parts;
}

function MyNotes({
  notes, signedIn, saving, noteError, video, currentTime, onSeek, onSignIn, onSave, onDelete,
}: {
  notes: PersonalNote[];
  signedIn: boolean;
  saving: boolean;
  noteError: string;
  video: boolean;
  currentTime: () => number;
  onSeek: (seconds: number) => void;
  onSignIn: () => void;
  onSave: (body: string, timestamp: number | null, id?: string) => Promise<void>;
  onDelete: (id: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [attach, setAttach] = useState(false);
  const [stamp, setStamp] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  if (!signedIn) {
    return (
      <div className="learn-notes-empty">
        <NotebookPen className="icon" aria-hidden="true" />
        <div>
          <h3>Your private notes</h3>
          <p className="learn-copy">Sign in to keep notes on your account. Only you can read them.</p>
        </div>
        <Button type="button" onClick={onSignIn}>Sign in</Button>
      </div>
    );
  }
  return (
    <div className="learn-mine">
      {noteError && <p className="learn-save" role="status">{noteError}</p>}
      <form className="learn-note-form" onSubmit={(event) => {
        event.preventDefault();
        const body = draft.trim();
        if (!body || saving) return;
        void onSave(body, attach ? stamp : null).then(() => {
          setDraft('');
          setAttach(false);
          setStamp(null);
          setSaved(true);
        }).catch(() => undefined);
      }}>
        <Textarea label="Add a note" placeholder="Write down an idea, question, or reminder…" value={draft} maxLength={4000} rows={4} onChange={(event) => { setDraft(event.target.value); setSaved(false); }} />
        {video && (
          <Checkbox
            label={attach && stamp != null ? `Attach to ${formatClock(stamp)}` : 'Attach to the current moment'}
            checked={attach}
            onChange={(event) => {
              const next = event.target.checked;
              setAttach(next);
              setStamp(next ? currentTime() : null);
            }}
          />
        )}
        <div className="learn-note-form__actions"><Button type="submit" size="small" disabled={!draft.trim() || saving}>{saving ? 'Saving…' : 'Save note'}</Button>{saved && <span className="learn-note-saved" role="status"><Check className="icon icon--small" aria-hidden="true" />Saved</span>}</div>
      </form>
      {notes.length === 0 ? (
        <section className="learn-notes-empty-panel" aria-labelledby="learn-saved-notes-heading">
          <div className="learn-section-head learn-section-head--compact">
            <h3 id="learn-saved-notes-heading">Saved notes</h3>
            <p>0</p>
          </div>
          <p className="learn-copy">Notes you save here stay with this lesson.</p>
        </section>
      ) : (
        <>
          <div className="learn-section-head learn-section-head--compact">
            <h3>Saved notes</h3>
            <p>{notes.length}</p>
          </div>
          <ul className="learn-notes">
            {notes.map((note) => (
              <li key={note.id}>
                <PersonalNoteCard note={note} video={video} saving={saving} currentTime={currentTime} onSeek={onSeek} onSave={onSave} onDelete={onDelete} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PersonalNoteCard({
  note, video, saving, currentTime, onSeek, onSave, onDelete,
}: {
  note: PersonalNote;
  video: boolean;
  saving: boolean;
  currentTime: () => number;
  onSeek: (seconds: number) => void;
  onSave: (body: string, timestamp: number | null, id?: string) => Promise<void>;
  onDelete: (id: string) => void;
}) {
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);
  const [attach, setAttach] = useState(note.timestamp != null);
  const [stamp, setStamp] = useState<number | null>(note.timestamp);

  useEffect(() => {
    if (editing) return;
    setDraft(note.body);
    setAttach(note.timestamp != null);
    setStamp(note.timestamp);
  }, [editing, note.body, note.timestamp]);

  useEffect(() => {
    if (editing) fieldRef.current?.focus();
  }, [editing]);

  function cancel() {
    setDraft(note.body);
    setAttach(note.timestamp != null);
    setStamp(note.timestamp);
    setEditing(false);
  }

  if (editing) {
    return (
      <form className="learn-note-form learn-note-form--edit" onSubmit={(event) => {
        event.preventDefault();
        const body = draft.trim();
        if (!body || saving) return;
        void onSave(body, attach ? stamp : null, note.id).then(() => setEditing(false)).catch(() => undefined);
      }} onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          cancel();
        }
      }}>
        <Textarea ref={fieldRef} label="Edit note" value={draft} maxLength={4000} rows={4} onChange={(event) => setDraft(event.target.value)} />
        {video && (
          <Checkbox
            label={attach && stamp != null ? `Attach to ${formatClock(stamp)}` : 'Attach to the current moment'}
            checked={attach}
            onChange={(event) => {
              const next = event.target.checked;
              setAttach(next);
              setStamp(next ? (stamp ?? currentTime()) : null);
            }}
          />
        )}
        <div className="learn-note-form__actions">
          <Button type="submit" size="small" disabled={!draft.trim() || saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
          <Button type="button" variant="ghost" size="small" onClick={cancel}>Cancel</Button>
        </div>
      </form>
    );
  }

  return (
    <article className="learn-note">
      <div className="learn-note__top">
        {note.timestamp != null && <button className="learn-stamp" type="button" onClick={() => onSeek(note.timestamp || 0)}>{formatClock(note.timestamp)}</button>}
        <div className="learn-note__tools">
          <Button variant="icon-only" size="small" aria-label="Edit note" onClick={() => setEditing(true)}><Pencil className="icon icon--small" /></Button>
          <Button variant="icon-only" size="small" aria-label="Delete note" onClick={() => onDelete(note.id)}><Trash2 className="icon icon--small" /></Button>
        </div>
      </div>
      <p>{note.body}</p>
      {note.updatedAt > 0 && <time dateTime={new Date(note.updatedAt).toISOString()}>{noteWhen(note.updatedAt)}</time>}
    </article>
  );
}

function noteWhen(updatedAt: number) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(updatedAt));
}

function Resources({ resources }: { resources: LessonPayload['resources'] }) {
  if (!resources.length) {
    return (
      <div className="learn-notes-empty">
        <Paperclip className="icon" aria-hidden="true" />
        <div>
          <h3>No resources yet</h3>
          <p className="learn-copy">No files or links were added to this lesson.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="learn-resources-wrap">
      <div className="learn-section-head learn-section-head--compact">
        <h3>Lesson files</h3>
        <p>{resources.length}</p>
      </div>
      <ul className="learn-resources">
        {resources.map((resource) => (
          <li className="learn-resource" key={resource.id}>
            {resource.kind === 'image' ? (
              <img src={resource.url} alt="" />
            ) : (
              <span className="learn-resource__icon">
                {resource.kind === 'link' ? <Link2 className="icon icon--small" aria-hidden="true" /> : <FileText className="icon icon--small" aria-hidden="true" />}
              </span>
            )}
            <span className="learn-resource__copy">
              <strong>{resource.title}</strong>
              <small>
                {resource.kind === 'image' ? (
                  <><ImageIcon className="icon icon--small" aria-hidden="true" /> Image</>
                ) : (
                  <><Link2 className="icon icon--small" aria-hidden="true" /> Link</>
                )}
              </small>
            </span>
            <a href={resource.url} target="_blank" rel="noreferrer">
              {resource.kind === 'image' ? 'View' : 'Open'}
              <ExternalLink className="icon icon--small" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
