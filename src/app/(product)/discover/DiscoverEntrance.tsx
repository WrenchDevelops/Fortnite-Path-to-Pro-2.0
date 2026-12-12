'use client';

import { ArrowDown } from 'lucide-react';
import { motion, MotionConfig, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../components/ui/Button';
import { siteAsset } from '../../../lib/site-assets';

const ease = [0.4, 0, 0.2, 1] as const;
const revealEase = [0.22, 1, 0.36, 1] as const;
const heading = 'Every pro starts somewhere.';

const buttonSpring = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 38,
  mass: 0.8,
};
const scrollSpring = { stiffness: 800, damping: 26, mass: 0.18, restDelta: 0.0005 };
const desktopQuery = '(min-width: 1024px)';
const shiftEnd = 0.22;

type StageMetrics = {
  contentW: number;
  startW: number;
  endW: number;
  startTop: number;
  view: number;
  padTop: number;
  padBottom: number;
  introHeight: number;
};

function mix(from: number, to: number, amount: number) {
  return from + (to - from) * amount;
}

function shiftProgress(progress: number) {
  return Math.min(1, Math.max(0, progress / shiftEnd));
}

type DiscoverEntranceProps = {
  children: ReactNode;
};

function readWrappedLines(headingNode: HTMLElement) {
  const textNode = headingNode.querySelector('.discover-intro__line-text')?.firstChild;
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return [heading];
  const text = textNode.textContent ?? heading;
  const range = document.createRange();
  const lines: string[] = [];
  let lineStart = 0;
  let previousTop: number | null = null;

  for (let index = 0; index < text.length; index += 1) {
    range.setStart(textNode, index);
    range.setEnd(textNode, index + 1);
    const rect = range.getBoundingClientRect();
    if (!rect.height) continue;
    if (previousTop !== null && rect.top - previousTop > 4) {
      lines.push(text.slice(lineStart, index).trim());
      lineStart = index;
    }
    previousTop = rect.top;
  }

  lines.push(text.slice(lineStart).trim());
  const wrapped = lines.filter(Boolean);
  return wrapped.length ? wrapped : [heading];
}

type StoryBeatData = {
  label: string;
  ghost: string;
  lines: [string, string];
  copy: string;
  note: string;
};

const storyBeats: StoryBeatData[] = [
  { label: '01 / The player', ghost: 'PLAYER', lines: ['Meet', 'Deckzee.'], copy: 'Deckzee is a competitive Fortnite player, coach, and the creator of Path to Pro.', note: 'The player behind Path to Pro' },
  { label: '02 / The coach', ghost: 'COACH', lines: ['From play', 'to coaching.'], copy: 'Deckzee’s coaching experience and approach will be introduced here.', note: 'Temporary copy' },
  { label: '03 / Path to Pro', ghost: 'PATH', lines: ['The path', 'to pro.'], copy: 'The story behind the Path to Pro masterclass will be introduced here.', note: 'Temporary copy' },
];

function StoryBeat({ beat, index, progress, pinned }: { beat: StoryBeatData; index: number; progress: MotionValue<number>; pinned: boolean }) {
  const center = [0.31, 0.58, 0.85][index];
  const points = [center - 0.16, center - 0.07, center + 0.06, center + 0.18];
  const opacity = useTransform(progress, points, [0, 1, 1, index === 2 ? 1 : 0]);
  const y = useTransform(progress, points, ['125%', '0%', '0%', index === 2 ? '0%' : '-125%']);
  const scale = useTransform(progress, points, [0.94, 1, 1, index === 2 ? 1 : 0.96]);
  const rotateX = useTransform(progress, points, [5, 0, 0, index === 2 ? 0 : -4]);
  const filter = useTransform(progress, points, ['blur(4px)', 'blur(0px)', 'blur(0px)', index === 2 ? 'blur(0px)' : 'blur(3px)']);
  const line1 = useTransform(progress, [center - 0.16, center - 0.075], ['105%', '0%']);
  const line2 = useTransform(progress, [center - 0.14, center - 0.055], ['105%', '0%']);
  const indicator = useTransform(progress, points, [0.25, 1, 1, index === 2 ? 1 : 0.25]);
  return (
    <motion.article className={`story-beat story-beat--${index + 1}`} style={pinned ? { opacity, y, scale, rotateX, filter } : undefined}>
      <span className="story-beat__ghost" aria-hidden="true">{beat.ghost}</span>
      <div className="story-beat__content">
        <motion.p className="story-beat__index" style={pinned ? { opacity: indicator } : undefined}>{beat.label}</motion.p>
        <p className="story-beat__note">{beat.note}</p>
        <h2 className="story-beat__heading">
          <span className="story-beat__line"><motion.span style={pinned ? { y: line1 } : undefined}>{beat.lines[0]}</motion.span></span>
          <span className="story-beat__line"><motion.span style={pinned ? { y: line2 } : undefined}>{beat.lines[1]}</motion.span></span>
        </h2>
        <p className="story-beat__copy">{beat.copy}</p>
      </div>
    </motion.article>
  );
}

function StoryProgress({ progress, index }: { progress: MotionValue<number>; index: number }) {
  const center = [0.31, 0.58, 0.85][index];
  const opacity = useTransform(progress, [center - 0.16, center - 0.07, center + 0.06, center + 0.18], [0.25, 1, 1, index === 2 ? 1 : 0.25]);
  return <motion.span style={{ opacity }} />;
}

export function DiscoverEntrance({ children }: DiscoverEntranceProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const metricsRef = useRef<StageMetrics | null>(null);
  const travelRef = useRef(0);
  const pinRef = useRef(false);
  const [lines, setLines] = useState([heading]);
  const [pin, setPin] = useState(false);
  const [metrics, setMetrics] = useState<StageMetrics | null>(null);
  const { scrollY } = useScroll({ container: scrollRef });
  const progress = useTransform(scrollY, (value) => {
    const distance = travelRef.current;
    if (distance <= 0) return 0;
    return Math.min(1, Math.max(0, value / distance));
  });
  const smooth = useSpring(progress, scrollSpring);
  const copyOpacity = useTransform(smooth, [0, 0.14], [1, 0]);
  const copyY = useTransform(smooth, [0, 0.14], [0, -72]);
  const progressOpacity = useTransform(smooth, [0.12, 0.2], [0, 1]);
  const videoWidth = useTransform(smooth, (value) => {
    const current = metricsRef.current;
    if (!current) return 0;
    return mix(current.startW, current.endW, shiftProgress(value));
  });
  const videoX = useTransform(smooth, (value) => {
    const current = metricsRef.current;
    if (!current) return 0;
    const amount = shiftProgress(value);
    return mix((current.contentW - current.startW) / 2, 0, amount);
  });
  const videoY = useTransform(smooth, (value) => {
    const current = metricsRef.current;
    if (!current) return 0;
    const amount = shiftProgress(value);
    const height = mix(current.startW, current.endW, amount) * 9 / 16;
    const initialTop = current.introHeight + 64;
    return mix(initialTop - (current.view - height) / 2, 0, amount);
  });

  metricsRef.current = metrics;
  pinRef.current = pin;

  useMotionValueEvent(copyOpacity, 'change', (value) => {
    const node = copyRef.current;
    if (!node || !pinRef.current) return;
    if (value < 0.05) node.setAttribute('inert', '');
    else node.removeAttribute('inert');
  });

  useLayoutEffect(() => {
    const node = headingRef.current;
    if (!node) return undefined;
    let cancelled = false;
    const apply = () => {
      if (cancelled || !headingRef.current) return;
      const wrapped = readWrappedLines(headingRef.current);
      if (wrapped.join(' ') !== heading) return;
      setLines((current) => (current.join('\n') === wrapped.join('\n') ? current : wrapped));
    };
    if (document.fonts?.status === 'loaded') apply();
    else document.fonts?.ready.then(apply);
    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const frame = frameRef.current;
    const stage = stageRef.current;
    if (!scroll || !frame || !stage) return undefined;

    const apply = () => {
      const narrow = !window.matchMedia(desktopQuery).matches;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (narrow || reduceMotion || scroll.clientHeight < 640) {
        travelRef.current = 0;
        metricsRef.current = null;
        scroll.style.removeProperty('--discover-stick');
        scroll.style.removeProperty('--discover-view');
        scroll.style.removeProperty('--discover-travel');
        setPin(false);
        setMetrics(null);
        return;
      }

      const styles = getComputedStyle(scroll);
      const padTop = parseFloat(styles.paddingTop);
      const padBottom = parseFloat(styles.paddingBottom);
      const padLeft = parseFloat(styles.paddingLeft);
      const padRight = parseFloat(styles.paddingRight);
      const view = scroll.clientHeight - padTop - padBottom;
      const contentW = scroll.clientWidth - padLeft - padRight;
      const startW = Math.min(contentW, 900);
      const endW = contentW * 0.54;
      const startTop = stage.offsetTop;
      const travel = Math.round(view * 3.8);
      scroll.style.setProperty('--discover-stick', `${(padBottom - padTop) / 2}px`);
      scroll.style.setProperty('--discover-view', `${view}px`);
      scroll.style.setProperty('--discover-travel', `${travel}px`);
      const introHeight = copyRef.current?.offsetHeight ?? 0;
      const next = { contentW, startW, endW, startTop, view, padTop, padBottom, introHeight };
      travelRef.current = travel;
      metricsRef.current = next;
      setMetrics(next);
      setPin(true);
    };

    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(scroll);
    const desktop = window.matchMedia(desktopQuery);
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    desktop.addEventListener('change', apply);
    motionQuery.addEventListener('change', apply);
    return () => {
      observer.disconnect();
      desktop.removeEventListener('change', apply);
      motionQuery.removeEventListener('change', apply);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const scroll = scrollRef.current;
    if (!video || !scroll) return;

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let active = false;
    const openingTime = 5; // Skip the montage's black opening.
    let target = openingTime;
    let position = openingTime;
    let seekStarted = 0;
    let seekTimeout = 0;
    let slowSeeks = 0;
    let measuredSeeks = 0;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;

    const stop = () => {
      active = false;
      cancelAnimationFrame(frame);
      frame = 0;
      window.clearTimeout(seekTimeout);
      video.removeAttribute('src');
      video.load();
      video.style.visibility = 'hidden';
    };
    const updateTarget = () => {
      video.style.opacity = String(Math.min(1, Math.max(0, scroll.scrollTop / 120)));
      if (!Number.isFinite(video.duration)) return;
      const distance = Math.max(1, scroll.scrollHeight - scroll.clientHeight);
      target = openingTime + Math.max(0, Math.min(1, scroll.scrollTop / distance)) * Math.max(0, video.duration - openingTime - 0.09);
      if (active && !frame) frame = requestAnimationFrame(tick);
    };
    const tick = () => {
      frame = 0;
      if (!active) return;
      position += (target - position) * 0.22;
      if (Math.abs(target - position) < 0.025) position = target;
      if (!video.seeking && Math.abs(video.currentTime - position) > 0.04) {
        seekStarted = performance.now();
        seekTimeout = window.setTimeout(stop, 2000);
        video.currentTime = position;
      }
      if (Math.abs(target - position) > 0.025 || video.seeking) frame = requestAnimationFrame(tick);
    };
    const onSeeked = () => {
      if (!active) return;
      window.clearTimeout(seekTimeout);
      if (seekStarted) {
        measuredSeeks += 1;
        if (performance.now() - seekStarted > 250) slowSeeks += 1;
        seekStarted = 0;
        // Sustained slow decoding is more distracting than a still image.
        if (measuredSeeks >= 8 && slowSeeks >= 6) { stop(); return; }
      }
      video.style.visibility = 'visible';
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const start = () => {
      stop();
      if (motionPreference.matches || connection?.saveData || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) return;
      active = true;
      slowSeeks = 0;
      measuredSeeks = 0;
      position = openingTime;
      target = openingTime;
      video.src = siteAsset('/discover/montage.mp4');
      video.load();
    };
    const onLoaded = () => {
      if (!active) return;
      updateTarget();
    };
    const resizeObserver = new ResizeObserver(updateTarget);
    resizeObserver.observe(scroll);
    const scrollContent = scroll.querySelector('.discover-stage');
    if (scrollContent) resizeObserver.observe(scrollContent);
    scroll.addEventListener('scroll', updateTarget, { passive: true });
    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('error', stop);
    motionPreference.addEventListener('change', start);
    start();
    return () => {
      stop();
      resizeObserver.disconnect();
      scroll.removeEventListener('scroll', updateTarget);
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', stop);
      motionPreference.removeEventListener('change', start);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="discover__hero" aria-hidden="true">
        <img
          className="discover__hero-image"
          src="/discover/discover-hero-fortnite.png"
          alt=""
        />
        <video ref={videoRef} className="discover__hero-image discover__hero-video" muted playsInline preload="metadata" aria-hidden="true" />
        <div className="discover__hero-shade" />
      </div>
      {children}
      <div className="discover__scroll" ref={scrollRef}>
        <div className={pin ? 'discover-stage discover-stage--pin' : 'discover-stage'}>
        <div className="discover-stage__frame" ref={frameRef}>
        <div className="discover-intro">
          <motion.div
            className="discover-intro__copy"
            ref={copyRef}
            style={pin ? { opacity: copyOpacity, y: copyY } : undefined}
          >
          <h2 className="discover-intro__heading type-display" ref={headingRef}>
            {lines.map((line, index) => (
              <span className="discover-intro__line" key={line}>
                <motion.span
                  className="discover-intro__line-text"
                  initial={{ y: '110%' }}
                  animate={{ y: '0%' }}
                  transition={{
                    duration: 0.52,
                    delay: 0.1 + index * 0.06,
                    ease: revealEase,
                  }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h2>
          <motion.p
            className="discover-intro__lede"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.43, delay: 0.22, ease }}
          >
            Discover competitive Fortnite through the eyes of Deckzee.
          </motion.p>
          <div className="discover-intro__actions">
            <motion.div
              className="discover-intro__action"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                y: { ...buttonSpring, delay: 0.3 },
                opacity: { duration: 0.4, delay: 0.3, ease },
              }}
            >
              <Button>Explore masterclasses</Button>
            </motion.div>
            <motion.div
              className="discover-intro__action"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                y: { ...buttonSpring, delay: 0.39 },
                opacity: { duration: 0.4, delay: 0.39, ease },
              }}
            >
              <Button
                variant="secondary"
                href="#introduction-trailer"
                trailingIcon={<ArrowDown className="discover-intro__arrow" />}
              >
                Meet Deckzee
              </Button>
            </motion.div>
          </div>
          </motion.div>
        </div>
          <motion.div
            className="discover-intro__stage"
            ref={stageRef}
            style={pin ? { width: videoWidth, x: videoX, y: videoY } : undefined}
          >
          <motion.div
            className="discover-intro__player"
            id="introduction-trailer"
            tabIndex={-1}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.4, ease }}
          >
            <iframe
              src="https://www.youtube.com/embed/fHoOzid9HqQ"
              title="Introduction trailer"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </motion.div>
          </motion.div>
          <section className="story" aria-label="Chapter 01: Meet Deckzee">
            <div className="story__stack">
              {storyBeats.map((beat, index) => <StoryBeat key={beat.label} beat={beat} index={index} progress={smooth} pinned={pin} />)}
            </div>
            <motion.div className="story__progress" aria-hidden="true" style={{ opacity: progressOpacity }}>{storyBeats.map((beat, index) => <StoryProgress key={beat.label} index={index} progress={smooth} />)}</motion.div>
          </section>
        </div>
        </div>
      </div>
    </MotionConfig>
  );
}
