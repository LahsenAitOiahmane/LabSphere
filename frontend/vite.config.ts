import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Keep the browser's Host header, as Nginx does on the VM: the gateway then sees
      // a same-origin request instead of refusing every write with a CORS 403.
      '/api': { target: 'http://127.0.0.1:8080', changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'src/equipment.ts',
        'src/App.tsx',
        'src/HealthPage.tsx',
        'src/health.ts',
        'src/EquipmentSearch.tsx',
        'src/EquipmentWorkspace.tsx',
        'src/equipmentApi.ts',
        'src/auth.ts',
        'src/registerQuery.ts',
        'src/gateway.ts',
        'src/useApiQuery.ts',
        'src/useSession.ts',
        'src/pwa.ts',
        'src/screenScale.ts',
        'src/maintenanceApi.ts',
        'src/calibrationApi.ts',
        'src/stockApi.ts',
        'src/ui.tsx',
        'src/motion.tsx',
        'src/AuthGate.tsx',
        'src/ModuleIcon.tsx',
        'src/CommandPalette.tsx',
        'src/LandingPage.tsx',
        'src/UserMenu.tsx',
        'src/permissions.ts',
        'src/MaintenancePage.tsx',
        'src/CalibrationPage.tsx',
        'src/StockPage.tsx',
        'src/DocumentsPage.tsx',
        'src/mocks.ts',
        'src/DashboardPage.tsx',
        'src/charts.tsx',
        'src/dashboardData.ts',
        'src/dashboardApi.ts',
        'src/LifeRecordPage.tsx',
        'src/lifeRecord.ts',
        'src/lifeRecordDemo.ts',
        'src/QrCode.tsx',
      ],
      reporter: ['text', 'lcov'],
      thresholds: { lines: 80, branches: 80, functions: 80, statements: 80 },
    },
  },
});
