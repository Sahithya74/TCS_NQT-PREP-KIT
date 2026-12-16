import { motion } from 'framer-motion'

export type Mood = 'happy' | 'thinking' | 'excited'

/**
 * "Nova", the friendly guide used across lessons. Original SVG; animates by
 * blinking, and moves its mouth while `talking` is true (driven by narration).
 */
export function Mascot({ size = 120, talking = false, mood = 'happy', className = '' }:
  { size?: number; talking?: boolean; mood?: Mood; className?: string }) {
  return (
    <motion.svg viewBox="0 0 120 130" width={size} height={size * 1.08} className={className} aria-hidden
      animate={{ y: [0, -3, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
      {/* body */}
      <path d="M28 128c0-22 14-34 32-34s32 12 32 34" fill="#7c5cff" />
      <path d="M50 96l10 12 10-12" fill="#fff" opacity=".9" />
      {/* head */}
      <circle cx="60" cy="54" r="36" fill="#ffd9c2" />
      {/* hair */}
      <path d="M24 52c0-24 16-36 36-36s36 12 36 34c-8-10-22-14-34-14-14 0-28 6-38 16z" fill="#2d2350" />
      {/* graduation cap */}
      <path d="M60 4l34 12-34 12-34-12z" fill="#2d2350" />
      <path d="M90 17v14" stroke="#ffb84d" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="90" cy="33" r="3" fill="#ffb84d" />
      {/* cheeks */}
      <circle cx="38" cy="66" r="5" fill="#ff9aa8" opacity=".55" />
      <circle cx="82" cy="66" r="5" fill="#ff9aa8" opacity=".55" />
      {/* eyes (blink) */}
      <motion.g animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, repeat: Infinity, times: [0, 0.9, 0.95, 1] }} style={{ originY: '56px' }}>
        <circle cx="46" cy="56" r="4.5" fill="#2d2350" />
        <circle cx="74" cy="56" r="4.5" fill="#2d2350" />
        <circle cx="47.5" cy="54.5" r="1.4" fill="#fff" />
        <circle cx="75.5" cy="54.5" r="1.4" fill="#fff" />
      </motion.g>
      {mood === 'thinking' && <path d="M40 45l10-2M70 43l10 2" stroke="#2d2350" strokeWidth="2.5" strokeLinecap="round" />}
      {/* mouth */}
      {talking ? (
        <motion.ellipse cx="60" cy="74" rx="7" fill="#7a2940" animate={{ ry: [2, 6, 3, 5, 2] }} transition={{ duration: 0.6, repeat: Infinity }} />
      ) : mood === 'excited' ? (
        <path d="M49 70q11 14 22 0z" fill="#7a2940" />
      ) : mood === 'thinking' ? (
        <path d="M53 75q7-3 14 0" stroke="#7a2940" strokeWidth="3" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M50 71q10 9 20 0" stroke="#7a2940" strokeWidth="3" fill="none" strokeLinecap="round" />
      )}
    </motion.svg>
  )
}
