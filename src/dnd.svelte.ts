import { giftTarget, targetKey } from './shared/domain';
import type { Gift, Target } from './shared/types';
import { app } from './store.svelte';

/**
 * Pointer-based drag and drop for gift cards (works with mouse and touch, unlike HTML5 DnD).
 *
 * Lists register as drop zones with `use:dropZone={target}`; cards inside them carry `data-gift-id`.
 * While dragging, `drag` says which list the pointer is over and which gift the drop would land before
 * (null = end of list); GiftList uses that to draw the insertion line.
 */
export const drag = $state<{ id: string | null; overKey: string | null; before: string | null }>({
  id: null,
  overKey: null,
  before: null,
});

const zones = new Map<string, Target>();

export function dropZone(node: HTMLElement, target: Target | null) {
  let key: string | null = null;
  function set(t: Target | null) {
    if (key) zones.delete(key);
    key = t ? targetKey(t) : null;
    if (t && key) {
      zones.set(key, t);
      node.dataset.dropKey = key;
    } else {
      delete node.dataset.dropKey;
    }
  }
  set(target);
  return { update: set, destroy: () => set(null) };
}

/** Pixels the pointer must travel before a press on the grip turns into a drag. */
const THRESHOLD = 4;
/** Distance from the top / bottom of the viewport where the page auto-scrolls (clears the bars). */
const EDGE_TOP = 90;
const EDGE_BOTTOM = 110;

/** Start tracking a press on a card's grip (pointerdown handler). */
export function startDrag(e: PointerEvent, gift: Gift, card: HTMLElement) {
  if (e.button !== 0 || drag.id !== null) return;
  e.preventDefault();
  const grip = e.currentTarget as HTMLElement;
  grip.setPointerCapture(e.pointerId);

  const startX = e.clientX;
  const startY = e.clientY;
  let x = startX;
  let y = startY;
  let ghost: HTMLElement | null = null;
  let raf = 0;
  let done = false;
  const fromKey = targetKey(giftTarget(gift));

  function begin() {
    const r = card.getBoundingClientRect();
    ghost = card.cloneNode(true) as HTMLElement;
    ghost.classList.add('drag-ghost');
    ghost.removeAttribute('data-gift-id');
    // Layout styles go inline: the clone keeps the card's scoped classes (e.g. `position: relative`), which
    // would otherwise beat the global .drag-ghost rule.
    Object.assign(ghost.style, {
      position: 'fixed',
      zIndex: '50',
      margin: '0',
      pointerEvents: 'none',
      width: `${r.width}px`,
      left: `${r.left}px`,
      top: `${r.top}px`,
    });
    document.body.appendChild(ghost);
    document.body.classList.add('dragging-gift');
    drag.id = gift.id;
    raf = requestAnimationFrame(autoScroll);
  }

  function locate() {
    if (!ghost) return;
    ghost.style.transform = `translate(${x - startX}px, ${y - startY}px)`;
    const zone = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-key]');
    const key = zone?.dataset.dropKey;
    if (!zone || !key || !zones.has(key)) return clear();

    const items = [...zone.querySelectorAll<HTMLElement>('[data-gift-id]')];
    let before: string | null = null;
    for (const el of items) {
      if (el.dataset.giftId === gift.id) continue;
      const r = el.getBoundingClientRect();
      if (y < r.top + r.height / 2) {
        before = el.dataset.giftId ?? null;
        break;
      }
    }
    // Dropping right back where it started does nothing, so don't show a target for it.
    if (key === fromKey) {
      const i = items.findIndex((el) => el.dataset.giftId === gift.id);
      if (i >= 0 && (items[i + 1]?.dataset.giftId ?? null) === before) return clear();
    }
    drag.overKey = key;
    drag.before = before;
  }

  function clear() {
    drag.overKey = null;
    drag.before = null;
  }

  function autoScroll() {
    const h = window.innerHeight;
    let dy = 0;
    if (y < EDGE_TOP) dy = -(EDGE_TOP - y);
    else if (y > h - EDGE_BOTTOM) dy = y - (h - EDGE_BOTTOM);
    if (dy !== 0) {
      window.scrollBy(0, Math.round(dy / 4));
      locate();
    }
    raf = requestAnimationFrame(autoScroll);
  }

  function onmove(ev: PointerEvent) {
    x = ev.clientX;
    y = ev.clientY;
    if (!ghost) {
      if (Math.hypot(x - startX, y - startY) < THRESHOLD) return;
      begin();
    }
    locate();
  }

  function finish(commit: boolean) {
    if (done) return;
    done = true;
    grip.removeEventListener('pointermove', onmove);
    grip.removeEventListener('pointerup', onup);
    grip.removeEventListener('pointercancel', oncancel);
    grip.removeEventListener('lostpointercapture', oncancel);
    window.removeEventListener('keydown', onkey, true);
    if (grip.hasPointerCapture(e.pointerId)) grip.releasePointerCapture(e.pointerId);
    cancelAnimationFrame(raf);
    const started = ghost !== null;
    ghost?.remove();
    document.body.classList.remove('dragging-gift');

    const key = drag.overKey;
    const before = drag.before;
    drag.id = null;
    clear();
    if (!commit || !started || !key) return;
    const target = zones.get(key);
    // Use the latest copy of the gift: a background refresh may have bumped its version mid-drag.
    const current = app.snapshot.gifts.find((g) => g.id === gift.id);
    if (target && current) app.dragGift(current, target, before);
  }

  const onup = () => finish(true);
  const oncancel = () => finish(false);
  function onkey(ev: KeyboardEvent) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      finish(false);
    }
  }

  grip.addEventListener('pointermove', onmove);
  grip.addEventListener('pointerup', onup);
  grip.addEventListener('pointercancel', oncancel);
  grip.addEventListener('lostpointercapture', oncancel);
  window.addEventListener('keydown', onkey, true);
}
