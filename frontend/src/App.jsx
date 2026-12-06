import React, { useCallback, useEffect, useState } from 'react';
import { fetchAnalytics, fetchHealth } from './api/client';
import Layout from './components/Layout';
import AboutModelPage from './pages/AboutModelPage';
import AnalyticsPage from './pages/AnalyticsPage';
import DashboardPage from './pages/DashboardPage';
import DetectionPage from './pages/DetectionPage';
import HistoryPage from './pages/HistoryPage';

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);

  const loadCoreData = useCallback(async () => {
    setHealthLoading(true);
    setAnalyticsLoading(true);
    setAnalyticsError(null);

    try {
      const [healthRes, analyticsRes] = await Promise.all([
        fetchHealth(),
        fetchAnalytics(),
      ]);
      setHealth(healthRes);
      setAnalytics(analyticsRes);
    } catch (err) {
      setAnalyticsError(
        err.message ||
          'Unable to reach FastAPI backend. Ensure Uvicorn is running on port 8000.'
      );
      setHealth(null);
    } finally {
      setHealthLoading(false);
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  const handleRefreshAll = () => {
    loadCoreData();
    setHistoryRefreshTick((n) => n + 1);
  };

  const handlePredictionSuccess = () => {
    loadCoreData();
    setHistoryRefreshTick((n) => n + 1);
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      health={health}
      healthLoading={healthLoading}
      onRefreshAll={handleRefreshAll}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          analytics={analytics}
          loading={analyticsLoading}
          error={analyticsError}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'detect' && (
        <DetectionPage
          samples={analytics?.sample_transactions || []}
          onPredictionSuccess={handlePredictionSuccess}
        />
      )}

      {activePage === 'history' && (
        <HistoryPage
          refreshTrigger={historyRefreshTick}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'analytics' && (
        <AnalyticsPage
          analytics={analytics}
          loading={analyticsLoading}
          error={analyticsError}
        />
      )}

      {activePage === 'about' && <AboutModelPage analytics={analytics} />}
    </Layout>
  );
}
