import { ReactNode } from 'react'
import { motion } from 'framer-motion'

interface GlassCardProps {
  children: ReactNode
  className?: string
  hover?: boolean
  animate?: boolean
  delay?: number
}

export function GlassCard({
  children,
  className = '',
  hover = false,
  animate = true,
  delay = 0,
}: GlassCardProps) {
  const cls = `${hover ? 'glass-card-hover' : 'glass-card'} ${className}`

  if (animate) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay }}
        className={cls}
      >
        {children}
      </motion.div>
    )
  }

  return <div className={cls}>{children}</div>
}
