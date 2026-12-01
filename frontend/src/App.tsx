import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { AdminPage } from './pages/AdminPage';
import { AlertsPage } from './pages/AlertsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { AssetsPage } from './pages/AssetsPage';
import { CommandCentrePage } from './pages/CommandCentrePage';
import { DigitalTwinPage } from './pages/DigitalTwinPage';
import { EnergyPage } from './pages/EnergyPage';
import { EnvironmentPage } from './pages/EnvironmentPage';
import { LoginPage } from './pages/LoginPage';
import { LogisticsPage } from './pages/LogisticsPage';
import { OfflineSyncPage } from './pages/OfflineSyncPage';
import { SimulatorPage } from './pages/SimulatorPage';

const ProtectedRoutes: React.FC = () => {
  const { user, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-polar-bg flex items-center justify-center text-sm text-polar-frost">
        Initializing POLARIS-DT session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell />;
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/" element={<CommandCentrePage />} />
            <Route path="/digital-twin" element={<DigitalTwinPage />} />
            <Route path="/energy" element={<EnergyPage />} />
            <Route path="/environment" element={<EnvironmentPage />} />
            <Route path="/assets" element={<AssetsPage />} />
            <Route path="/logistics" element={<LogisticsPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/offline-sync" element={<OfflineSyncPage />} />
            <Route path="/simulator" element={<SimulatorPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/architecture" element={<ArchitecturePage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
