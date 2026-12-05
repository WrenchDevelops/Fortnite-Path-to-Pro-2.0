'use client';

import Image from 'next/image';
import { clsx } from 'clsx';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { CircleAlert } from 'lucide-react';
import type { ComponentPropsWithoutRef, PointerEvent, ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { siteAsset } from '../../lib/site-assets';
import { authEase, enterItem, enterParent, pressSpring } from './auth-motion';
import './auth-stage.css';

type ImageSource = ComponentPropsWithoutRef<typeof Image>['src'];

type AuthArt = {
  src: ImageSource;
  alt: string;
  background?: ImageSource;
  video?: string;
};

function imageUrl(src: ImageSource) {
  if (typeof src === 'string') return src;
  if ('src' in src) return src.src;
  return src.default.src;
}

const PLAYBACK_RATE = 0.8;
const FRAME_MS = 1000 / 12;

function AuthArtVideo({
  src, poster, label, reduced,
}: {
  src: string;
  poster: string;
  label: string;
  reduced: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d', { alpha: true });
    if (!video || !canvas || !context) return;
    const player = video;
    const surface = canvas;
    const drawing = context;

    const frames: ImageBitmap[] = [];
    let capturing = false;
    let captureBlocked = false;
    let lastCapture = 0;
    let usingFrames = false;
    let reversing = false;
    let reverseFrom = 0;
    let reverseStarted = 0;
    let frameIndex = 0;
    let direction = 1;
    let lastStep = 0;
    let raf = 0;

    function draw(index: number) {
      const bitmap = frames[index];
      if (!bitmap) return;
      if (surface.width !== bitmap.width || surface.height !== bitmap.height) {
        surface.width = bitmap.width;
        surface.height = bitmap.height;
      }
      drawing.clearRect(0, 0, surface.width, surface.height);
      drawing.drawImage(bitmap, 0, 0);
    }

    function tick(now: number) {
      raf = requestAnimationFrame(tick);
      if (reduced || document.hidden) {
        player.pause();
        return;
      }
      if (reversing) {
        if (player.seeking || now - lastStep < FRAME_MS) return;
        lastStep = now;
        const next = reverseFrom - ((now - reverseStarted) / 1000) * PLAYBACK_RATE;
        if (next <= 0) {
          reversing = false;
          player.currentTime = 0;
          void player.play().catch(() => {});
          return;
        }
        player.currentTime = next;
        return;
      }
      if (!usingFrames) {
        if (player.playbackRate !== PLAYBACK_RATE) player.playbackRate = PLAYBACK_RATE;
        if (player.paused) void player.play().catch(() => {});
        const duration = player.duration;
        if (!Number.isFinite(duration) || duration === 0) return;
        if (!captureBlocked && !capturing && frames.length < 90 && now - lastCapture >= FRAME_MS) {
          lastCapture = now;
          capturing = true;
          createImageBitmap(player).then((bitmap) => {
            frames.push(bitmap);
            capturing = false;
          }).catch(() => {
            capturing = false;
            captureBlocked = true;
          });
        }
        if (player.currentTime >= duration - 0.05) {
          player.pause();
          if (frames.length > 1) {
            usingFrames = true;
            direction = -1;
            frameIndex = frames.length - 1;
            lastStep = now;
            surface.hidden = false;
            player.style.visibility = 'hidden';
            draw(frameIndex);
          } else {
            reversing = true;
            reverseFrom = duration;
            reverseStarted = now;
            lastStep = now;
          }
        }
        return;
      }
      if (now - lastStep < FRAME_MS) return;
      lastStep = now;
      const next = frameIndex + direction;
      if (next >= frames.length || next < 0) direction *= -1;
      frameIndex = Math.max(0, Math.min(frames.length - 1, frameIndex + direction));
      draw(frameIndex);
    }

    canvas.hidden = true;
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      frames.forEach((frame) => frame.close());
    };
  }, [reduced]);

  return (
    <>
      <video
        ref={videoRef}
        className="login-page__art-video"
        src={src}
        poster={poster}
        muted
        playsInline
        preload="auto"
        aria-label={label}
      />
      <canvas ref={canvasRef} className="login-page__art-video" aria-hidden="true" />
    </>
  );
}

export function AuthPage({ className, children, embedded = false }: { className?: string; children: ReactNode; embedded?: boolean }) {
  const Tag = embedded ? 'div' : 'main';
  return (
    <Tag className={clsx('login-page', embedded && 'login-page--embedded', className)}>
      {embedded ? null : (
        <a className="login-page__brand" href="/">
          <Image className="login-page__brand-mark" src={siteAsset('/assets/path-to-pro-logo.png')} alt="" width={40} height={40} priority />
          <span>Path to Pro</span>
        </a>
      )}
      {children}
    </Tag>
  );
}

export function AuthCard({
  titleId, art, children,
}: {
  titleId: string;
  art: AuthArt;
  children: ReactNode;
}) {
  const reduced = useReducedMotion() === true;
  const shiftX = useMotionValue(0);
  const shiftY = useMotionValue(0);
  const x = useSpring(shiftX, { stiffness: 70, damping: 18, mass: 0.6 });
  const y = useSpring(shiftY, { stiffness: 70, damping: 18, mass: 0.6 });

  useEffect(() => {
    function pause() {
      if (document.hidden) {
        shiftX.set(0);
        shiftY.set(0);
      }
    }
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, [shiftX, shiftY]);

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (reduced || document.hidden) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    shiftX.set(Math.max(-3, Math.min(3, px * 6)));
    shiftY.set(Math.max(-2, Math.min(2, py * 4)));
  }

  function onPointerLeave() {
    shiftX.set(0);
    shiftY.set(0);
  }

  return (
    <motion.section
      className="login-page__card"
      aria-labelledby={titleId}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.45, ease: authEase }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className={clsx('login-page__art', art.video && 'login-page__art--video')}>
        <div className="login-page__art-bg">
          {art.background ? (
            <Image src={art.background} alt="" priority fill sizes="(max-width: 1099px) 100vw, 540px" />
          ) : null}
        </div>
        <div className={clsx('login-page__art-character', art.video && 'login-page__art-character--video')}>
          <motion.div className="login-page__art-float" style={{ x, y }}>
            {art.video ? (
              <AuthArtVideo src={art.video} poster={imageUrl(art.src)} label={art.alt} reduced={reduced} />
            ) : (
              <Image
                className="login-page__art-character-image"
                src={art.src}
                alt={art.alt}
                priority
                sizes="(max-width: 1099px) 100vw, 670px"
              />
            )}
          </motion.div>
        </div>
      </div>
      <div className="login-page__form-slot">
        <div className="login-page__form-scale">
          {children}
        </div>
      </div>
    </motion.section>
  );
}

export function AuthForm({ className, children, ...props }: ComponentPropsWithoutRef<'form'>) {
  const reduced = useReducedMotion() === true;
  return (
    <motion.div
      className="login-page__form-motion"
      variants={enterParent}
      initial={reduced ? false : 'hidden'}
      animate="show"
    >
      <form className={clsx('login-page__form', className)} {...props}>
        {children}
      </form>
    </motion.div>
  );
}

export function AuthItem({ className, children }: { className?: string; children: ReactNode }) {
  return <motion.div className={className} variants={enterItem}>{children}</motion.div>;
}

export function AuthPress({
  className, disabled, children,
}: {
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const reduced = useReducedMotion() === true;
  return (
    <motion.div
      className={clsx('login-page__submit-motion', className)}
      variants={enterItem}
      whileTap={reduced || disabled ? undefined : { scale: 0.97 }}
      transition={pressSpring}
    >
      {children}
    </motion.div>
  );
}

export function AuthReveal({ className, children }: { className?: string; children: ReactNode }) {
  const reduced = useReducedMotion() === true;
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      transition={{ duration: reduced ? 0 : 0.24, ease: authEase }}
    >
      {children}
    </motion.div>
  );
}

export function AuthTap({
  children, type = 'button', ...props
}: ComponentPropsWithoutRef<typeof motion.button>) {
  const reduced = useReducedMotion() === true;
  return (
    <motion.button
      {...props}
      type={type}
      whileTap={reduced ? undefined : { scale: 0.97 }}
      transition={pressSpring}
    >
      {children}
    </motion.button>
  );
}

export function AuthErrorToast({ message, id }: { message?: string | null; id?: string }) {
  const reduced = useReducedMotion() === true;
  return <AnimatePresence>{message ? <motion.p key={message} id={id} className="login-page__toast" role="alert" initial={reduced ? false : { y: 96 }} animate={{ y: 0 }} exit={reduced ? { opacity: 0 } : { y: 96 }} transition={{ duration: reduced ? 0 : 0.42, ease: authEase }}><CircleAlert aria-hidden="true" /><span>{message}</span></motion.p> : null}</AnimatePresence>;
}
