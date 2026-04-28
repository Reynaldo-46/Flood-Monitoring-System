import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/authStore';
import { Layout } from './components/layout/Layout';
import Login         from './pages/Login';
import Dashboard     from './pages/Dashboard';
import Alerts        from './pages/Alerts';
import Rescue        from './pages/Rescue';
import Evacuation    from './pages/Evacuation';
import Announcements from './pages/Announcements';
import Analytics     from './pages/Analytics';
import AuditLogs     from './pages/AuditLogs';
import RiskMapPage   from './pages/RiskMap';
import Users from './pages/Users';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 10000 },
  },
});

function Protected({ children }) {
  const { token } = useAuthStore();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={
            <Protected>
              <Layout>
                <Routes>
                  <Route path="/"              element={<Dashboard />} />
                  <Route path="/alerts"        element={<Alerts />} />
                  <Route path="/rescue"        element={<Rescue />} />
                  <Route path="/evacuation"    element={<Evacuation />} />
                  <Route path="/risk-map"      element={<RiskMapPage />} />
                  <Route path="/announcements" element={<Announcements />} />
                  <Route path="/analytics"     element={<Analytics />} />
                  <Route path="/audit"         element={<AuditLogs />} />
                  <Route path="/users"         element={<Users />} />
                </Routes>
              </Layout>
            </Protected>
          } />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}