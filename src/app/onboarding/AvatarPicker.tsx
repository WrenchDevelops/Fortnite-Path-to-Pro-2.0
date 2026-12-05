'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Camera, Check, Pencil, Plus, UserRound, X, ZoomIn, MoveHorizontal, MoveVertical } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { Button } from '../../components/ui/Button';

const MAX_SIZE = 5 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

type Props = { avatarUrl?: string; onConfirm: (file: File) => void; onError: (message: string) => void; variant?: 'onboarding' | 'settings' | 'banner'; onRemove?: () => void };

export function AvatarPicker({ avatarUrl, onConfirm, onError, variant = 'onboarding', onRemove }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const reduced = useReducedMotion() === true;

  function select(file?: File) {
    if (!file) return;
    if (!TYPES.includes(file.type) || file.size > MAX_SIZE) { onError('Choose a PNG, JPG, or WebP image under 5 MB.'); return; }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => { URL.revokeObjectURL(url); onError(''); setZoom(1); setX(0); setY(0); setSource(img); };
    img.onerror = () => { URL.revokeObjectURL(url); onError('This image could not be opened. Choose another picture.'); };
    img.src = url;
  }
  useEffect(() => { if (source && dialog.current && !dialog.current.open) dialog.current.showModal(); }, [source]);
  useEffect(() => {
    if (!source || !canvas.current) return;
    const ctx = canvas.current.getContext('2d');
    if (!ctx) return;
    const outputWidth = variant === 'banner' ? 1024 : 512;
    const outputHeight = variant === 'banner' ? 320 : 512;
    const ratio = outputWidth / outputHeight;
    const sourceRatio = source.naturalWidth / source.naturalHeight;
    const cropHeight = sourceRatio > ratio ? source.naturalHeight / zoom : source.naturalWidth / ratio / zoom;
    const cropWidth = cropHeight * ratio;
    const left = (source.naturalWidth - cropWidth) * (x + 1) / 2;
    const top = (source.naturalHeight - cropHeight) * (y + 1) / 2;
    ctx.clearRect(0, 0, outputWidth, outputHeight);
    ctx.drawImage(source, left, top, cropWidth, cropHeight, 0, 0, outputWidth, outputHeight);
  }, [source, zoom, x, y, variant]);
  useEffect(() => { if (!confirmed) return; const timer = window.setTimeout(() => setConfirmed(false), 1400); return () => window.clearTimeout(timer); }, [confirmed]);
  function close() { dialog.current?.close(); setSource(null); preview.current?.focus(); }
  function save() {
    canvas.current?.toBlob((blob) => {
      if (!blob) { onError('Could not crop this image. Please try again.'); return; }
      onConfirm(new File([blob], 'profile-picture.png', { type: 'image/png' }));
      onError(''); setConfirmed(true); close();
    }, 'image/png');
  }
  function drop(event: DragEvent<HTMLDivElement>) { event.preventDefault(); setDragging(false); select(event.dataTransfer.files[0]); }

  return <>
    {variant === 'banner' ? <div className="settings-banner-picker">
      <button ref={preview} type="button" className="settings-banner-picker__preview" aria-label={avatarUrl ? 'Adjust profile banner' : 'Upload profile banner'} onClick={() => input.current?.click()}>
        {avatarUrl ? <img src={avatarUrl} alt="" /> : <span>Upload a banner</span>}
      </button>
      <div className="settings-banner-picker__actions"><Button type="button" variant="secondary" onClick={() => input.current?.click()}>{avatarUrl ? 'Change banner' : 'Upload banner'}</Button>{avatarUrl && <Button type="button" variant="ghost" onClick={() => { onRemove?.(); onError(''); }}>Remove</Button>}</div>
      <input ref={input} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" tabIndex={-1} aria-hidden="true" onChange={(event) => { select(event.target.files?.[0]); event.target.value = ''; }} />
    </div> : variant === 'settings' ? <div className="settings-picture">
      <div className={`settings-picture__image${dragging ? ' is-dragging' : ''}`} onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={drop}>
        <button ref={preview} type="button" className="settings-picture__preview" aria-label={avatarUrl ? 'Choose a different profile picture' : 'Choose a profile picture'} onClick={() => input.current?.click()}>
          <AnimatePresence initial={false}>
            {avatarUrl ? <motion.img key={avatarUrl} className="settings-picture__photo" src={avatarUrl} alt="" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.22 }} /> : <motion.span key="empty" className="settings-picture__placeholder" exit={{ opacity: 0 }}><UserRound aria-hidden="true" /></motion.span>}
          </AnimatePresence>
          <AnimatePresence>
            {confirmed && <motion.span key="confirmed" className="settings-picture__badge" initial={reduced ? false : { opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 28 }}><Check aria-hidden="true" /></motion.span>}
          </AnimatePresence>
        </button>
      </div>
      <div className="settings-picture__details">
        <p className="settings-picture__description">Your picture appears on your player profile.</p>
        <div className="settings-picture__actions">
          <Button type="button" variant="secondary" onClick={() => input.current?.click()}>{avatarUrl ? 'Change picture' : 'Upload picture'}</Button>
          {avatarUrl && <Button type="button" variant="ghost" onClick={() => { onRemove?.(); onError(''); }}>Remove</Button>}
        </div>
        <p className="settings-picture__hint">JPG, PNG or WebP · Up to 5 MB</p>
      </div>
      <input ref={input} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" tabIndex={-1} aria-hidden="true" onChange={(event) => { select(event.target.files?.[0]); event.target.value = ''; }} />
    </div> : <div className="avatar-upload">
      <div className={`avatar-upload__target${dragging ? ' is-dragging' : ''}`} onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={drop}>
        <motion.button ref={preview} type="button" className="avatar-upload__preview" aria-label={avatarUrl ? 'Change profile picture' : 'Upload a picture'} onClick={() => input.current?.click()} whileTap={reduced ? undefined : { scale: 0.97 }}>
          <AnimatePresence initial={false} mode="popLayout">
            {avatarUrl ? <motion.img key={avatarUrl} src={avatarUrl} alt="Your selected profile picture" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.22 }} /> : <motion.span key="empty" className="avatar-upload__placeholder" exit={{ opacity: 0 }}><UserRound aria-hidden="true" /></motion.span>}
          </AnimatePresence>
          {avatarUrl && <span className="avatar-upload__hover" aria-hidden="true"><Camera /></span>}
        </motion.button>
        <motion.button type="button" className="avatar-upload__add" aria-label={avatarUrl ? 'Change profile picture' : 'Choose profile picture'} onClick={() => input.current?.click()} whileHover={reduced ? undefined : { rotate: 10 }} whileTap={reduced ? undefined : { scale: 0.97 }}>
          <AnimatePresence mode="wait" initial={false}><motion.span key={confirmed ? 'confirmed' : avatarUrl ? 'edit' : 'add'} initial={reduced ? false : { scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 480, damping: 24 }}>{confirmed ? <Check /> : avatarUrl ? <Pencil /> : <Plus />}</motion.span></AnimatePresence>
        </motion.button>
        <input ref={input} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" tabIndex={-1} aria-hidden="true" onChange={(event) => { select(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      <p className="avatar-upload__label">{avatarUrl ? 'Your profile picture' : 'Upload a picture'}</p>
      <p className="avatar-upload__hint">JPG, PNG or WebP · Up to 5 MB</p>
    </div>}
    <dialog ref={dialog} className={`avatar-crop${variant === 'banner' ? ' avatar-crop--banner' : ''}`} aria-labelledby="avatar-crop-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="avatar-crop__header"><div><h2 id="avatar-crop-title">{variant === 'banner' ? 'Adjust your banner' : 'Adjust your picture'}</h2><p>{variant === 'banner' ? 'Position the image so the important details stay visible.' : 'Make it look just right on your player card.'}</p></div><button className="avatar-crop__close" type="button" aria-label="Close picture editor" onClick={close}><X aria-hidden="true" /></button></div>
      <div className="avatar-crop__stage"><canvas ref={canvas} width={variant === 'banner' ? 1024 : 512} height={variant === 'banner' ? 320 : 512} className="avatar-crop__preview" aria-label={variant === 'banner' ? 'Banner crop preview' : 'Picture crop preview'} /></div>
      <div className="avatar-crop__controls">
        <label><span><ZoomIn aria-hidden="true" /> Zoom</span><input type="range" min="1" max="3" step="0.01" style={{ '--range-progress': `${(zoom - 1) * 50}%` } as CSSProperties} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
        <label><span><MoveHorizontal aria-hidden="true" /> Horizontal</span><input type="range" min="-1" max="1" step="0.01" style={{ '--range-progress': `${(x + 1) * 50}%` } as CSSProperties} value={x} onChange={(event) => setX(Number(event.target.value))} /></label>
        <label><span><MoveVertical aria-hidden="true" /> Vertical</span><input type="range" min="-1" max="1" step="0.01" style={{ '--range-progress': `${(y + 1) * 50}%` } as CSSProperties} value={y} onChange={(event) => setY(Number(event.target.value))} /></label>
      </div>
      <div className="avatar-crop__buttons"><Button type="button" variant="secondary" onClick={close}>Cancel</Button><Button type="button" onClick={save}>{variant === 'banner' ? 'Use banner' : 'Use picture'}</Button></div>
    </dialog>
  </>;
}

