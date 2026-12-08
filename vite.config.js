import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        host: '0.0.0.0',
        port: 3000,
        proxy: {
            '/api': {
                target: 'http://localhost:5050',
                changeOrigin: true,
            },
        },
    },
    preview: {
        host: '0.0.0.0',
        port: 4173,
        proxy: {
            '/api': {
                target: 'http://localhost:5050',
                changeOrigin: true,
            },
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks: function (id) {
                    if (id.includes('firebase'))
                        return 'firebase';
                    if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor'))
                        return 'charts';
                    if (id.includes('motion') || id.includes('framer'))
                        return 'motion';
                    if (id.includes('antd') || id.includes('@ant-design') || id.includes('rc-'))
                        return 'antd';
                    if (id.includes('node_modules'))
                        return 'vendor';
                },
            },
        },
        chunkSizeWarningLimit: 600,
    },
});
