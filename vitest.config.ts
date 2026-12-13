import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['frontend/src/**/*.test.ts', 'frontend/src/**/*.test.tsx'],
  },
});
