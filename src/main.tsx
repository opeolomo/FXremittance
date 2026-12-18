import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { SendPage } from './pages/SendPage';
import { RatesPage } from './pages/RatesPage';
import { TransfersPage } from './pages/TransfersPage';
import { TransferDetailPage } from './pages/TransferDetailPage';
import { RecipientsPage } from './pages/RecipientsPage';
import { AuthPage } from './pages/AuthPage';
import { VerifyPage } from './pages/VerifyPage';
import { AccountPage } from './pages/AccountPage';
import { IconsPage } from './pages/IconsPage';
import { RequireAuth } from './components/RequireAuth';
import { AuthProvider } from './state/AuthContext';
import { RatesProvider } from './state/RatesContext';
import { DraftProvider } from './state/DraftContext';
import { ThemeProvider } from './state/ThemeContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
    <AuthProvider>
    <RatesProvider>
      <DraftProvider>
        {/* HashRouter keeps the prototype deployable to any static host without rewrites. */}
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="send" element={<SendPage />} />
              <Route path="rates" element={<RatesPage />} />
              <Route path="transfers" element={<RequireAuth><TransfersPage /></RequireAuth>} />
              <Route path="transfers/:id" element={<RequireAuth><TransferDetailPage /></RequireAuth>} />
              <Route path="recipients" element={<RequireAuth><RecipientsPage /></RequireAuth>} />
              <Route path="login" element={<AuthPage mode="login" />} />
              <Route path="signup" element={<AuthPage mode="signup" />} />
              <Route path="verify" element={<RequireAuth><VerifyPage /></RequireAuth>} />
              <Route path="account" element={<RequireAuth><AccountPage /></RequireAuth>} />
              <Route path="icons" element={<IconsPage />} />
              <Route path="*" element={<HomePage />} />
            </Route>
          </Routes>
        </HashRouter>
      </DraftProvider>
    </RatesProvider>
    </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
);
