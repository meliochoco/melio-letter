import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 처럼 하위 주소에 올릴 때는 VITE_BASE=/저장소이름/ 으로 빌드한다
export default defineConfig({ base: process.env.VITE_BASE || '/', plugins: [react()], build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
