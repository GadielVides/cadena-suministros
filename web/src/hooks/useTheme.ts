import { useUIStore } from '../store/ui.store'

export function useTheme() {
  const { theme, toggleTheme } = useUIStore()
  return { theme, toggleTheme, isDark: theme === 'dark' }
}
