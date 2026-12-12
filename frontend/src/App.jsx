import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { MonitorProvider } from './context/MonitorContext'
import AppLayout from './components/AppLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Medicoes from './pages/Medicoes'
import Alerts from './pages/Alerts'
import Sustentabilidade from './pages/Sustentabilidade'
import Settings from './pages/Settings'
import Funcionarios from './pages/Funcionarios'
import RedefinirSenha from './pages/RedefinirSenha'

function ProtectedRoute({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

/** Só administradores; os demais voltam para a visão geral. */
function AdminRoute({ children }) {
  const { isAdmin } = useAuth()
  return isAdmin ? children : <Navigate to="/" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/redefinir-senha" element={<RedefinirSenha />} />
      <Route path="/" element={<ProtectedRoute><MonitorProvider><AppLayout /></MonitorProvider></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="medicoes" element={<Medicoes />} />
        <Route path="alertas" element={<Alerts />} />
        <Route path="sustentabilidade" element={<Sustentabilidade />} />
        <Route path="configuracoes" element={<Settings />} />
        <Route path="funcionarios" element={<AdminRoute><Funcionarios /></AdminRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
