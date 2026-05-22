import { motion } from 'framer-motion'

interface PageTitleProps {
  title: string
  subtitle?: string
}

export function PageTitle({ title, subtitle }: PageTitleProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="mb-6"
    >
      <h1 className="text-2xl font-semibold text-white tracking-tight">{title}</h1>
      {subtitle && <p className="text-white/60 mt-1 text-sm">{subtitle}</p>}
    </motion.div>
  )
}
