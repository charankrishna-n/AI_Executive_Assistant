import type { ReactNode } from 'react';
import React from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: string;
  style?: React.CSSProperties;
}

export default function Card({ children, className = '', padding = 'p-5', style }: CardProps) {
  return (
    <div
      className={`bg-white rounded-2xl ${padding} ${className}`}
      style={{ border: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', ...style }}
    >
      {children}
    </div>
  );
}
