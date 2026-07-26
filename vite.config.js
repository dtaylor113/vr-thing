import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import fs from 'fs';
import path from 'path';

function editSavePlugin() {
  return {
    name: 'edit-save',
    configureServer(server) {
      server.middlewares.use('/api/save-edits', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method not allowed');
          return;
        }
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          const outPath = path.resolve('edit-overrides.json');
          fs.writeFileSync(outPath, body, 'utf-8');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, path: outPath }));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [basicSsl(), editSavePlugin()],
  server: {
    host: true,
    watch: {
      ignored: ['**/originals/**', '**/*.{m4a,mp3,MP3,mp4,MP4,mov,MOV,avi,AVI,ply,glb,GLB,jpg,JPG,jpeg,JPEG,png,PNG,gif,GIF,tif,TIF,bmp,BMP,zip,ZIP,blend}'],
    },
  },
  build: {
    rollupOptions: {
      external: ['react-native-fs'],
    },
  },
});
