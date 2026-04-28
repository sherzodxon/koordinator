import React from 'react'

export default function EdexLogo({ className = '', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ color }}
    >
      <rect width="100" height="100" rx="24" fill="currentColor" fillOpacity="0.1"/>
      <path d="M20 50 L50 20 L80 50 L50 80 Z" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" fill="none"/>
      <path d="M35 50 L50 35 L65 50 L50 65 Z" fill="currentColor"/>
      <text x="50" y="54" textAnchor="middle" fontSize="12" fontWeight="800" fontFamily="sans-serif" fill="currentColor">EdEx</text>
    </svg>
  )
}
