// Swipe an item left to take it off the list. Vertical drags are left to the
// browser (touch-action: pan-y on the row), so scrolling the list still works;
// a mostly-sideways leftward drag moves the row, and letting go past the
// threshold removes it. Anything shorter springs back.
import { useRef, useState, type MouseEvent, type PointerEvent } from "react";

const START_PX = 10; // movement before deciding scroll vs swipe
const REMOVE_FRACTION = 0.35; // of the row's width...
const REMOVE_MAX_PX = 120; // ...or this, whichever is less

export function useSwipeToRemove(onRemove: () => void) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; width: number } | null>(null);
  const swiping = useRef(false);
  const latestDx = useRef(0);
  // The click that ends a swipe must not also tick the item.
  const swallowClick = useRef(false);

  function move(next: number) {
    latestDx.current = next;
    setDx(next);
  }

  function reset() {
    start.current = null;
    swiping.current = false;
    setDragging(false);
  }

  return {
    dx,
    dragging,
    handlers: {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        start.current = { x: e.clientX, y: e.clientY, width: e.currentTarget.offsetWidth };
        swiping.current = false;
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const s = start.current;
        if (!s) return;
        const mx = e.clientX - s.x;
        const my = e.clientY - s.y;
        if (!swiping.current) {
          if (Math.abs(my) > START_PX && Math.abs(my) >= Math.abs(mx)) {
            start.current = null; // it's a scroll
            return;
          }
          if (mx > -START_PX || Math.abs(mx) < Math.abs(my) * 1.5) return;
          swiping.current = true;
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        move(Math.min(0, mx));
      },
      onPointerUp() {
        const s = start.current;
        const wasSwiping = swiping.current;
        reset();
        if (!s || !wasSwiping) return;
        swallowClick.current = true;
        setTimeout(() => (swallowClick.current = false), 300);
        if (-latestDx.current >= Math.min(REMOVE_MAX_PX, s.width * REMOVE_FRACTION)) {
          move(-s.width);
          // Let the slide-out finish before the row disappears.
          setTimeout(onRemove, 160);
        } else {
          move(0);
        }
      },
      onPointerCancel() {
        reset();
        move(0);
      },
      onClickCapture(e: MouseEvent<HTMLElement>) {
        if (!swallowClick.current) return;
        swallowClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
    },
  };
}
