'use client';

import { X } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { LoginScreen } from '../../app/login/LoginScreen';
import { Button } from '../ui/Button';
import '../../app/login/login-page.css';
import './auth-dialog.css';

export type AuthMode = 'login' | 'create';

export function AuthDialog({ mode, onClose }: { mode: AuthMode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);

  useEffect(() => setRoot(document.body), []);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!node.open) node.showModal();
    return () => {
      if (node.open) node.close();
    };
  }, [root]);

  if (!root) return null;

  return createPortal(
    <dialog
      ref={dialog}
      className="auth-dialog"
      aria-label={mode === 'create' ? 'Create account' : 'Login'}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <LoginScreen initialMode={mode} embedded />
      <Button className="auth-dialog__close" variant="icon-only" size="small" aria-label="Close" leadingIcon={<X />} onClick={onClose} />
    </dialog>,
    root,
  );
}
