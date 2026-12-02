'use client';

import { useEffect } from 'react';

type Mode = 'idle' | 'active' | 'hot';
type Paint = { color: string; inset: string };

const HOT = 'data-scrollbar-hot';
const ACTIVE = 'data-scrollbar-active';

/**
 * Fades and widens native scrollbars while scrolling or pointing at them.
 * Scrolling, dragging, and keyboard behavior stay on the browser scrollbar.
 */
export function ScrollbarBehavior() {
  useEffect(() => {
    const root = document.documentElement;
    const rootStyle = getComputedStyle(root);
    const paints: Record<Mode, Paint> = {
      idle: {
        color: rootStyle.getPropertyValue('--scrollbar-thumb-idle').trim() || '#35353F',
        inset: rootStyle.getPropertyValue('--scrollbar-inset').trim() || '2px',
      },
      active: {
        color: rootStyle.getPropertyValue('--scrollbar-thumb-active').trim() || '#35353F',
        inset: rootStyle.getPropertyValue('--scrollbar-inset').trim() || '2px',
      },
      hot: {
        color: rootStyle.getPropertyValue('--scrollbar-thumb-hover').trim() || '#50505D',
        inset: rootStyle.getPropertyValue('--scrollbar-inset-hover').trim() || '1px',
      },
    };
    const easing = rootStyle.getPropertyValue('--ease-interaction').trim() || 'cubic-bezier(0.4, 0, 0.2, 1)';
    const slot = Number.parseFloat(rootStyle.getPropertyValue('--scrollbar-size')) || 10;
    const modes = new WeakMap<HTMLElement, Mode>();
    const timers = new WeakMap<HTMLElement, number>();
    const animations = new WeakMap<HTMLElement, Animation>();
    const touched = new Set<HTMLElement>();
    let hot: HTMLElement | null = null;
    let dragHost: HTMLElement | null = null;
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let pointerSeen = false;

    function onBlur() {
      dragHost = null;
      setHot(null);
    }

    function duration() {
      const value = getComputedStyle(root).getPropertyValue('--time-scrollbar').trim();
      const amount = Number.parseFloat(value);
      if (Number.isNaN(amount)) return 180;
      return value.endsWith('ms') || !value.endsWith('s') ? amount : amount * 1000;
    }

    function readPaint(el: HTMLElement): Paint {
      const style = getComputedStyle(el);
      return {
        color: style.getPropertyValue('--scrollbar-thumb-color').trim() || paints.idle.color,
        inset: style.getPropertyValue('--scrollbar-thumb-inset').trim() || paints.idle.inset,
      };
    }

    function apply(el: HTMLElement, paint: Paint) {
      el.style.setProperty('--scrollbar-thumb-color', paint.color);
      el.style.setProperty('--scrollbar-thumb-inset', paint.inset);
    }

    function animateTo(el: HTMLElement, from: Paint, to: Paint) {
      const running = animations.get(el);
      apply(el, from);
      running?.cancel();
      const time = duration();
      if (time <= 0) {
        apply(el, to);
        return;
      }
      const animation = el.animate(
        [
          { '--scrollbar-thumb-color': from.color, '--scrollbar-thumb-inset': from.inset },
          { '--scrollbar-thumb-color': to.color, '--scrollbar-thumb-inset': to.inset },
        ] as Keyframe[],
        { duration: time, easing, fill: 'forwards' },
      );
      animations.set(el, animation);
      animation.addEventListener('finish', () => {
        apply(el, to);
        animation.cancel();
        if (animations.get(el) === animation) animations.delete(el);
      }, { once: true });
    }

    function modeOf(el: HTMLElement): Mode {
      if (el.hasAttribute(HOT)) return 'hot';
      if (el.hasAttribute(ACTIVE)) return 'active';
      return 'idle';
    }

    function render(el: HTMLElement) {
      const next = modeOf(el);
      if (modes.get(el) === next) return;
      const from = readPaint(el);
      modes.set(el, next);
      touched.add(el);
      animateTo(el, from, paints[next]);
    }

    function setHot(next: HTMLElement | null) {
      if (next === hot) return;
      const previous = hot;
      hot = next;
      previous?.removeAttribute(HOT);
      if (previous) render(previous);
      if (next) {
        next.setAttribute(HOT, '');
        render(next);
      }
    }

    function scrollbarHidden(el: HTMLElement) {
      return getComputedStyle(el).scrollbarWidth === 'none';
    }

    function onScrollbar(el: HTMLElement, x: number, y: number) {
      if (scrollbarHidden(el)) return false;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return false;

      if (el === root || el === document.scrollingElement) {
        const gutterY = window.innerWidth - root.clientWidth;
        const gutterX = window.innerHeight - root.clientHeight;
        const canY = root.scrollHeight - root.clientHeight > 1 && style.overflowY !== 'hidden';
        const canX = root.scrollWidth - root.clientWidth > 1 && style.overflowX !== 'hidden';
        if (canY && x >= window.innerWidth - (gutterY > 1 ? gutterY : slot) && y >= 0 && y <= window.innerHeight) return true;
        if (canX && y >= window.innerHeight - (gutterX > 1 ? gutterX : slot)) return true;
        return false;
      }

      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return false;
      const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0;
      const borderRight = Number.parseFloat(style.borderRightWidth) || 0;
      const borderTop = Number.parseFloat(style.borderTopWidth) || 0;
      const borderBottom = Number.parseFloat(style.borderBottomWidth) || 0;
      const gutterY = rect.width - el.clientWidth - borderLeft - borderRight;
      const gutterX = rect.height - el.clientHeight - borderTop - borderBottom;
      const canY = el.scrollHeight - el.clientHeight > 1 && style.overflowY !== 'hidden' && style.overflowY !== 'visible';
      const canX = el.scrollWidth - el.clientWidth > 1 && style.overflowX !== 'hidden' && style.overflowX !== 'visible';

      if (canY) {
        const width = gutterY > 1 ? gutterY : slot;
        const rtl = style.direction === 'rtl';
        const edge = rtl ? rect.left + borderLeft : rect.right - borderRight - width;
        if (x >= edge - 1 && x <= edge + width + 1 && y >= rect.top && y <= rect.bottom) return true;
      }
      if (canX) {
        const height = gutterX > 1 ? gutterX : slot;
        const edge = rect.bottom - borderBottom - height;
        if (y >= edge - 1 && y <= edge + height + 1 && x >= rect.left && x <= rect.right) return true;
      }
      return false;
    }

    function hostAt(x: number, y: number) {
      const stack = document.elementsFromPoint(x, y);
      const starts = stack.length > 0 ? stack : [document.scrollingElement, root];
      const seen = new Set<Element>();
      for (const start of starts) {
        if (!(start instanceof Element)) continue;
        let el: Element | null = start;
        while (el) {
          if (!seen.has(el)) {
            seen.add(el);
            if (el instanceof HTMLElement && onScrollbar(el, x, y)) return el;
          }
          el = el.parentElement;
        }
      }
      return null;
    }

    function flushPointer() {
      frame = 0;
      if (!pointerSeen) return;
      if (dragHost) {
        setHot(dragHost);
        return;
      }
      setHot(hostAt(pointerX, pointerY));
    }

    function schedulePointer() {
      if (frame) return;
      frame = window.requestAnimationFrame(flushPointer);
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      pointerSeen = true;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (event.buttons === 0) dragHost = null;
      schedulePointer();
    }

    function onPointerDown(event: PointerEvent) {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      const host = hostAt(event.clientX, event.clientY);
      if (!host) return;
      dragHost = host;
      setHot(host);
    }

    function onPointerUp(event: PointerEvent) {
      dragHost = null;
      if (event.pointerType === 'touch') return;
      pointerSeen = true;
      pointerX = event.clientX;
      pointerY = event.clientY;
      schedulePointer();
    }

    function onPointerOut(event: PointerEvent) {
      if (dragHost || event.relatedTarget) return;
      setHot(null);
    }

    function scrolledElement(event: Event) {
      const node = event.composedPath()[0];
      if (node instanceof HTMLElement) return node;
      if (node === document && document.scrollingElement instanceof HTMLElement) return document.scrollingElement;
      return null;
    }

    function onScroll(event: Event) {
      const el = scrolledElement(event);
      if (!el || scrollbarHidden(el)) return;
      const wasActive = el.hasAttribute(ACTIVE);
      el.setAttribute(ACTIVE, '');
      if (!wasActive) render(el);
      touched.add(el);
      const pending = timers.get(el);
      if (pending) window.clearTimeout(pending);
      timers.set(el, window.setTimeout(() => {
        el.removeAttribute(ACTIVE);
        render(el);
      }, 700));
    }

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.addEventListener('pointerout', onPointerOut);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('blur', onBlur);
    root.setAttribute('data-scrollbar', '');

    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', onBlur);
      if (frame) window.cancelAnimationFrame(frame);
      for (const el of touched) {
        const pending = timers.get(el);
        if (pending) window.clearTimeout(pending);
        animations.get(el)?.cancel();
        el.removeAttribute(HOT);
        el.removeAttribute(ACTIVE);
        el.style.removeProperty('--scrollbar-thumb-color');
        el.style.removeProperty('--scrollbar-thumb-inset');
      }
      root.removeAttribute('data-scrollbar');
    };
  }, []);

  return null;
}
