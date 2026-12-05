'use client';
import { X } from 'lucide-react';
import Image from 'next/image';
import { siteAsset } from '../../lib/site-assets';
import type { RefObject } from 'react';
export function UtilityPanel({kind, open, switching, onClose, closeRef}: {open: boolean; switching: boolean; kind:'chat' | 'notifications'; onClose: () => void; closeRef: RefObject<HTMLButtonElement | null>}) {
 const chat = kind === 'chat';
 const title = chat ? 'Chat' : 'Notifications';
 return <div className={`app-cart${switching && open ? ' app-cart--switching' : ''}`} id={`${kind}-panel`} aria-hidden={open ? undefined : true} inert={open ? undefined : true}><section className="app-cart__panel" aria-labelledby={`${kind}-title`}><header className="app-cart__header"><h2 className="app-cart__title" id={`${kind}-title`}>{title}</h2><button ref={closeRef} className="app-cart__close" type="button" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}><X className="icon icon--small" aria-hidden="true"/></button></header><div className="app-cart__body"><div className="drawer-empty app-cart__empty"><Image className="drawer-empty__art app-cart__art" src={siteAsset('/assets/containers/drawer-empty.png')} alt="" width={1254} height={1254}/><h3 className="drawer-empty__title app-cart__heading">{chat ? 'Chat is coming soon' : 'Notifications are coming soon'}</h3><p className="drawer-empty__copy app-cart__description">{chat ? 'Your conversations will appear here when chat is available.' : 'Updates will appear here when notifications are available.'}</p></div></div></section></div>;
}

