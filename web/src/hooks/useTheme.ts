import { useEffect } from 'react'
import { useUIStore } from '../store/ui.store'

export function useTheme() {
  const { theme, toggleTheme } = useUIStore()

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light')
    } else {
      document.documentElement.classList.remove('light')
    }
  }, [theme])

  return { theme, toggleTheme, isDark: theme === 'dark' }
}
