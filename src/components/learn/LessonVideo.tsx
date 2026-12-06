'use client';

import { Captions, Maximize, Minimize, PanelRight, Pause, Play, RectangleHorizontal, Settings, Volume2, VolumeX, X } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { activeCueIndex, cuesToVtt, formatClock, type TranscriptCue } from '../../lib/lesson-study';

export type LessonVideoHandle = {
  seek: (seconds: number) => void;
  currentTime: () => number;
};

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

function sourceQuality(height: number) {
  if (height >= 1000) return '1080p';
  if (height >= 700) return '720p';
  if (height >= 480) return '480p';
  if (height > 0) return `${height}p`;
  return 'Source';
}

export const LessonVideo = forwardRef<LessonVideoHandle, {
  lessonId: string;
  title: string;
  url: string;
  poster?: string;
  startAt: number;
  cues: TranscriptCue[] | null;
  theater: boolean;
  onTheater: () => void;
  onPlayingChange?: (playing: boolean) => void;
  onTick: (position: number, duration: number) => void;
  onPlayback: (position: number, duration: number) => void;
  sidebar?: ReactNode;
}>(function LessonVideo({ lessonId, title, url, poster, startAt, cues, theater, onTheater, onPlayingChange, onTick, onPlayback, sidebar }, ref) {
  const shellRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const resumed = useRef(false);
  const startRef = useRef(startAt);
  const tickRef = useRef(onTick);
  const saveRef = useRef(onPlayback);
  const playingRef = useRef(onPlayingChange);
  const hideTimer = useRef(0);
  const idleTimer = useRef(0);
  const suppressClick = useRef(false);
  const rateRef = useRef(1);
  const volumeRef = useRef(1);
  const mutedRef = useRef(false);
  const openSidebarAfterFull = useRef(false);
  const sidebarResize = useRef<{ startX: number; startWidth: number } | null>(null);
  const [trackUrl, setTrackUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [idlePaused, setIdlePaused] = useState(false);
  const [shown, setShown] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [captions, setCaptions] = useState(false);
  const [quality, setQuality] = useState('Source');
  const [menu, setMenu] = useState<'speed' | 'quality' | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(440);
  const [sidebarResizing, setSidebarResizing] = useState(false);
  startRef.current = startAt;
  tickRef.current = onTick;
  saveRef.current = onPlayback;
  playingRef.current = onPlayingChange;
  rateRef.current = rate;
  volumeRef.current = volume;
  mutedRef.current = muted;

  useImperativeHandle(ref, () => ({
    seek(seconds: number) {
      const video = videoRef.current;
      if (!video) return;
      const limit = Number.isFinite(video.duration) ? video.duration : seconds;
      video.currentTime = Math.min(Math.max(0, seconds), limit);
      void video.play().catch(() => undefined);
    },
    currentTime() {
      return videoRef.current?.currentTime || 0;
    },
  }), []);

  useEffect(() => {
    resumed.current = false;
    setPlaying(false);
    setIdlePaused(false);
    window.clearTimeout(idleTimer.current);
    playingRef.current?.(false);
    setTime(0);
    setDuration(0);
    setMenu(null);
    setSidebarOpen(false);
    openSidebarAfterFull.current = false;
  }, [lessonId]);

  useEffect(() => {
    if (!cues?.length) {
      setTrackUrl(null);
      setCaptions(false);
      return;
    }
    const next = URL.createObjectURL(new Blob([cuesToVtt(cues)], { type: 'text/vtt' }));
    setTrackUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [cues]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let lastTick = 0;
    let lastSave = 0;
    const publish = (force: boolean) => {
      if (!Number.isFinite(video.currentTime)) return;
      const now = Date.now();
      const length = Number.isFinite(video.duration) ? video.duration : 0;
      if (force || now - lastTick >= 250) {
        lastTick = now;
        setTime(video.currentTime);
        setDuration(length);
        tickRef.current(video.currentTime, length);
      }
      if (video.currentTime < 1) return;
      if (force || now - lastSave >= 5000) {
        lastSave = now;
        saveRef.current(video.currentTime, length);
      }
    };
    const onTime = () => publish(false);
    const onPause = () => { setPlaying(false); setShown(true); publish(true); playingRef.current?.(false); scheduleIdlePoster(); };
    const onPlay = () => { window.clearTimeout(idleTimer.current); setIdlePaused(false); setPlaying(true); playingRef.current?.(true); };
    const onMeta = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
      setQuality(sourceQuality(video.videoHeight));
      video.playbackRate = rateRef.current;
      video.volume = volumeRef.current;
      video.muted = mutedRef.current;
      if (resumed.current) return;
      resumed.current = true;
      const start = startRef.current;
      if (start > 0 && (!Number.isFinite(video.duration) || start < video.duration - 2)) {
        video.currentTime = start;
      }
      publish(true);
    };
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onPause);
    video.addEventListener('play', onPlay);
    video.addEventListener('loadedmetadata', onMeta);
    const onHide = () => { if (document.visibilityState === 'hidden') publish(true); };
    const onFull = () => {
      const isFullscreen = document.fullscreenElement === shellRef.current;
      setFullscreen(isFullscreen);
      if (isFullscreen && openSidebarAfterFull.current) {
        openSidebarAfterFull.current = false;
        setSidebarOpen(true);
      }
      // File pickers opened by embedded tools can force the browser out of
      // fullscreen. Keep the lesson panel mounted so the integration remains
      // available when the browser returns to the page.
    };
    document.addEventListener('visibilitychange', onHide);
    document.addEventListener('fullscreenchange', onFull);
    scheduleIdlePoster();
    return () => {
      publish(true);
      window.clearTimeout(idleTimer.current);
      window.clearTimeout(hideTimer.current);
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onPause);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('loadedmetadata', onMeta);
      document.removeEventListener('visibilitychange', onHide);
      document.removeEventListener('fullscreenchange', onFull);
    };
  }, [lessonId, url]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(null); };
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || !shellRef.current?.querySelector('.learn-menu.is-open')?.contains(target)) setMenu(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [menu]);

  function scheduleIdlePoster() {
    window.clearTimeout(idleTimer.current);
    if (!poster || !videoRef.current?.paused) return;
    idleTimer.current = window.setTimeout(() => {
      const shell = shellRef.current;
      if (videoRef.current?.paused && !shell?.matches(':hover') && !shell?.contains(document.activeElement)) {
        setIdlePaused(true);
        setShown(false);
      }
    }, 5000);
  }

  function reveal() {
    setShown(true);
    window.clearTimeout(idleTimer.current);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
       if (videoRef.current && !videoRef.current.paused && !menu && !sidebarOpen) setShown(false);
    }, 2400);
  }

  function onPointerLeave() {
    if (!videoRef.current?.paused) return;
    setShown(false);
    scheduleIdlePoster();
  }

  function onFocusLeave(event: ReactFocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (videoRef.current?.paused) {
      setShown(false);
      scheduleIdlePoster();
    }
  }

  function togglePlay() {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }

  function seekTo(seconds: number) {
    const video = videoRef.current;
    if (!video) return;
    const limit = Number.isFinite(video.duration) ? video.duration : seconds;
    video.currentTime = Math.min(Math.max(0, seconds), limit);
    setTime(video.currentTime);
    tickRef.current(video.currentTime, Number.isFinite(video.duration) ? video.duration : 0);
  }

  function setRateValue(next: number) {
    setRate(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
    setMenu(null);
  }

  function setVolumeValue(next: number) {
    const value = Math.min(1, Math.max(0, next));
    setVolume(value);
    setMuted(value === 0);
    if (videoRef.current) {
      videoRef.current.volume = value;
      videoRef.current.muted = value === 0;
    }
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  }

  function toggleFull() {
    const shell = shellRef.current;
    if (!shell) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shell.requestFullscreen().catch(() => undefined);
  }

  function toggleSidebar() {
    if (!sidebar) return;
    if (!fullscreen) {
      openSidebarAfterFull.current = true;
      void shellRef.current?.requestFullscreen().catch(() => { openSidebarAfterFull.current = false; });
      return;
    }
    setSidebarOpen((open) => !open);
    setShown(true);
  }

  function startSidebarResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    sidebarResize.current = { startX: event.clientX, startWidth: sidebarWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
    setSidebarResizing(true);
  }

  function moveSidebarResize(event: ReactPointerEvent<HTMLDivElement>) {
    const start = sidebarResize.current;
    if (!start) return;
    const maxWidth = Math.max(320, Math.min(960, window.innerWidth - 360));
    setSidebarWidth(Math.min(maxWidth, Math.max(320, start.startWidth + start.startX - event.clientX)));
  }

  function endSidebarResize(event: ReactPointerEvent<HTMLDivElement>) {
    sidebarResize.current = null;
    setSidebarResizing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function resizeSidebarByKeyboard(event: ReactKeyboardEvent<HTMLDivElement>) {
    const direction = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
    if (direction) {
      event.preventDefault();
      setSidebarWidth((width) => Math.min(960, Math.max(320, width + direction * 24)));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setSidebarWidth(320);
    } else if (event.key === 'End') {
      event.preventDefault();
      setSidebarWidth(960);
    }
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
    const key = event.key;
    if (key === ' ' || key === 'k') { event.preventDefault(); togglePlay(); }
    else if (key === 'ArrowLeft') { event.preventDefault(); seekTo(time - 5); }
    else if (key === 'ArrowRight') { event.preventDefault(); seekTo(time + 5); }
    else if (key === 'ArrowUp') { event.preventDefault(); setVolumeValue(volume + 0.05); }
    else if (key === 'ArrowDown') { event.preventDefault(); setVolumeValue(volume - 0.05); }
    else if (key === 'm') toggleMute();
    else if (key === 'f') toggleFull();
    else if (key === 'c' && cues?.length) setCaptions((on) => !on);
    else if (key === 't') onTheater();
    else return;
    reveal();
  }

  const active = cues?.length ? activeCueIndex(cues, time) : -1;
  const caption = active >= 0 && cues ? cues[active].text : '';
  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div
      ref={shellRef}
      className={`learn-player${shown || menu || sidebarOpen ? ' is-active' : ''}${playing ? ' is-playing' : ''}${idlePaused ? ' is-idle-paused' : ''}${sidebar ? ' has-sidebar' : ''}${sidebarOpen ? ' is-sidebar-open' : ''}${sidebarResizing ? ' is-sidebar-resizing' : ''}`}
      style={{ '--learn-sidebar-width': `${sidebarWidth}px` } as CSSProperties}
      onMouseEnter={reveal}
      onMouseMove={reveal}
      onMouseLeave={onPointerLeave}
      onBlur={onFocusLeave}
      onPointerDown={() => {
        if (!shown && playing) suppressClick.current = true;
        reveal();
      }}
      onFocus={reveal}
      onKeyDown={onKeyDown}
      tabIndex={0}
    >
      <div className="learn-player__media">
        <video
          key={url}
          ref={videoRef}
          src={url}
          playsInline
          preload="metadata"
          poster={poster || undefined}
          aria-label={title}
          onClick={() => {
            togglePlay();
            shellRef.current?.focus({ preventScroll: true });
          }}
        >
          {trackUrl && <track kind="captions" srcLang="en" label="English" src={trackUrl} />}
        </video>
        {poster && <img className="learn-player__idle-poster" src={poster} alt="" aria-hidden="true" draggable={false} />}
        {captions && caption && <p className="learn-caption">{caption}</p>}
        {!playing && (
          <button className="learn-player__play" type="button" aria-label="Play" onClick={(event) => {
            event.stopPropagation();
            togglePlay();
            shellRef.current?.focus({ preventScroll: true });
          }}>
            <Play className="icon" />
          </button>
        )}
        <div className="learn-controls">
        <div className="learn-scrubwrap">
          <input
            className="learn-scrub"
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(time, duration || 0)}
            aria-label="Seek"
            aria-valuetext={formatClock(time)}
            style={{ '--pct': `${progress}%` } as CSSProperties}
            onChange={(event) => seekTo(Number(event.target.value))}
          />
        </div>
        <div className="learn-controls__row">
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
            {playing ? <Pause className="icon icon--small" /> : <Play className="icon icon--small" />}
          </button>
          <span className="learn-time">{formatClock(time)} / {formatClock(duration)}</span>
          <label className="learn-volume">
            <button type="button" aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'} onClick={toggleMute}>
              {muted || volume === 0 ? <VolumeX className="icon icon--small" /> : <Volume2 className="icon icon--small" />}
            </button>
            <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label="Volume" style={{ '--pct': `${(muted ? 0 : volume) * 100}%` } as CSSProperties} onChange={(event) => setVolumeValue(Number(event.target.value))} />
          </label>
          <span className="learn-controls__spacer" />
          <div className={`learn-menu${menu === 'speed' ? ' is-open' : ''}`}>
            <button type="button" aria-haspopup="menu" aria-expanded={menu === 'speed'} aria-label={`Playback speed, ${rate}x`} onClick={() => setMenu(menu === 'speed' ? null : 'speed')}>{rate}x</button>
            {menu === 'speed' && (
              <div role="menu" aria-label="Playback speed">
                {speeds.map((option) => (
                  <button key={option} type="button" role="menuitemradio" aria-checked={option === rate} onClick={() => setRateValue(option)}>{option}x</button>
                ))}
              </div>
            )}
          </div>
          <div className={`learn-menu learn-quality${menu === 'quality' ? ' is-open' : ''}`}>
            <button type="button" aria-haspopup="menu" aria-expanded={menu === 'quality'} aria-label={`Quality, ${quality}`} onClick={() => setMenu(menu === 'quality' ? null : 'quality')}>
              <Settings className="icon icon--small" />
            </button>
            {menu === 'quality' && (
              <div role="menu" aria-label="Quality">
                <button type="button" role="menuitemradio" aria-checked="true">{quality}</button>
              </div>
            )}
          </div>
          <button type="button" aria-pressed={captions} disabled={!cues?.length} aria-label={cues?.length ? (captions ? 'Hide captions' : 'Show captions') : 'Captions are not available for this lesson'} onClick={() => setCaptions((on) => !on)}>
            <Captions className="icon icon--small" />
          </button>
          <button type="button" aria-pressed={theater} aria-label={theater ? 'Exit theater mode' : 'Enter theater mode'} onClick={onTheater}>
            <RectangleHorizontal className="icon icon--small" />
          </button>
          {sidebar && <button className="learn-player__sidebar-toggle" type="button" aria-pressed={sidebarOpen} aria-label={sidebarOpen ? 'Close lesson sidebar' : 'Open lesson sidebar'} onClick={toggleSidebar}>
            <PanelRight className="icon icon--small" />
          </button>}
          <button type="button" aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFull}>
            {fullscreen ? <Minimize className="icon icon--small" /> : <Maximize className="icon icon--small" />}
          </button>
        </div>
      </div>
      </div>
      {sidebar && (fullscreen || sidebarOpen) && <aside className="learn-player__sidebar" aria-label="Lesson Details" aria-hidden={!sidebarOpen}>
        <div
          className="learn-player__sidebar-resize"
          role="separator"
          aria-label="Resize lesson details"
          aria-orientation="vertical"
          aria-valuemin={320}
          aria-valuemax={960}
          aria-valuenow={Math.round(sidebarWidth)}
          tabIndex={sidebarOpen ? 0 : -1}
          onPointerDown={startSidebarResize}
          onPointerMove={moveSidebarResize}
          onPointerUp={endSidebarResize}
          onPointerCancel={endSidebarResize}
          onKeyDown={resizeSidebarByKeyboard}
        />
        <div className="learn-player__sidebar-head">
          <span>Lesson Details</span>
          <button type="button" aria-label="Close lesson sidebar" onClick={() => setSidebarOpen(false)}><X className="icon icon--small" /></button>
        </div>
        {sidebar}
      </aside>}
    </div>
  );
});

