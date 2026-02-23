import React, { useRef, useCallback } from 'react';

interface TouchScrollProps {
  children: React.ReactNode;
  className?: string;
}

export function TouchScroll({ children, className = '' }: TouchScrollProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const isDraggingRef = useRef(false);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    const el = scrollRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    startXRef.current = e.clientX;
    scrollLeftRef.current = el.scrollLeft;
    el.setPointerCapture(e.pointerId);
    e.stopPropagation();
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    const dx = e.clientX - startXRef.current;
    el.scrollLeft = scrollLeftRef.current - dx;
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    isDraggingRef.current = false;
    const el = scrollRef.current;
    if (el) {
      el.releasePointerCapture(e.pointerId);
    }
  }, []);

  return (
    <div
      ref={scrollRef}
      className={className}
      style={{ overflowX: 'auto', overflowY: 'hidden', touchAction: 'none', cursor: 'grab', WebkitOverflowScrolling: 'touch' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {children}
    </div>
  );
}
