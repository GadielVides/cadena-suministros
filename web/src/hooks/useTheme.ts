import { useEffect } from 'react'
import { useUIStore } from '../store/ui.store'

export function useTheme() {
  const { theme, toggleTheme } = useUIStore()

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light')
      document.documentElement.classList.remove('dark')
    } else {
      document.documentElement.classList.remove('light')
      document.documentElement.classList.add('dark')
    }
  }, [theme])

  return { theme, toggleTheme, isDark: theme === 'dark' }
}
