import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import ErroBoundary from './components/ErroBoundary'
import ConfigAusente from './components/ConfigAusente'
import { CONFIG_OK } from './lib/supabase'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErroBoundary>
    {!CONFIG_OK ? <ConfigAusente /> : (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
    )}
    </ErroBoundary>
  </StrictMode>,
)
