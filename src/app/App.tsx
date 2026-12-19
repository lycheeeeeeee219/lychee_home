import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from '../components/ui'
import { ThemeProvider } from '../components/theme/ThemeProvider'
import { AppRoutes } from './router'

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}
