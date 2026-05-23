import { motion } from 'framer-motion'

export function AuroraBg() {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden"
      style={{ backgroundColor: '#0F0C29' }}
    >
      {/* Static base gradient for always-visible color */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(ellipse at 20% 50%, rgba(74,0,224,0.30) 0%, transparent 55%),
            radial-gradient(ellipse at 80% 20%, rgba(142,45,226,0.28) 0%, transparent 55%),
            radial-gradient(ellipse at 60% 85%, rgba(18,194,233,0.22) 0%, transparent 50%)
          `,
        }}
      />

      {/* Animated blobs on top */}
      <motion.div
        animate={{ x: [0, 50, 0], y: [0, -40, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="aurora-blob absolute top-[-10%] left-[-6%] w-[520px] h-[520px] rounded-full blur-[110px]"
        style={{ background: 'rgba(74,0,224,0.55)' }}
      />
      <motion.div
        animate={{ x: [0, -35, 0], y: [0, 45, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
        className="aurora-blob absolute top-[30%] right-[-6%] w-[480px] h-[480px] rounded-full blur-[110px]"
        style={{ background: 'rgba(142,45,226,0.50)' }}
      />
      <motion.div
        animate={{ x: [0, 25, 0], y: [0, 30, 0] }}
        transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        className="aurora-blob absolute bottom-[-8%] left-[25%] w-[500px] h-[500px] rounded-full blur-[110px]"
        style={{ background: 'rgba(18,194,233,0.40)' }}
      />
      <motion.div
        animate={{ x: [0, -20, 0], y: [0, -25, 0] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut', delay: 5 }}
        className="aurora-blob absolute top-[55%] left-[5%] w-[360px] h-[360px] rounded-full blur-[100px]"
        style={{ background: 'rgba(106,17,203,0.35)' }}
      />
    </div>
  )
}
