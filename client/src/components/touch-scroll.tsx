import React from 'react';

interface TouchScrollProps {
  children: React.ReactNode;
  className?: string;
}

export function TouchScroll({ children, className = '' }: TouchScrollProps) {
  return (
    <div
      className={className}
      data-scroll-lock-scrollable="true"
      style={{
        overflowX: 'auto',
        overflowY: 'hidden',
        WebkitOverflowScrolling: 'touch',
        touchAction: 'pan-x',
        msOverflowStyle: 'none',
        scrollbarWidth: 'none',
      }}
    >
      {children}
    </div>
  );
}
