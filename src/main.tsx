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
import { RatesProvider } from './state/RatesContext';
import { DraftProvider } from './state/DraftContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RatesProvider>
      <DraftProvider>
        {/* HashRouter keeps the prototype deployable to any static host without rewrites. */}
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="send" element={<SendPage />} />
              <Route path="rates" element={<RatesPage />} />
              <Route path="transfers" element={<TransfersPage />} />
              <Route path="transfers/:id" element={<TransferDetailPage />} />
              <Route path="recipients" element={<RecipientsPage />} />
              <Route path="*" element={<HomePage />} />
            </Route>
          </Routes>
        </HashRouter>
      </DraftProvider>
    </RatesProvider>
  </StrictMode>,
);
