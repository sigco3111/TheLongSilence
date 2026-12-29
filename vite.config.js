import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { realpathSync } from 'node:fs';

/* A worktree symlinks node_modules to the main checkout, and Vite resolves the
   link to its real path before checking its serving allow-list — so three's
   Draco decoder came back 403 and the cabin kit silently fell back to
   primitives. Allow the real node_modules explicitly. */
const nm = (() => { try { return realpathSync('node_modules'); } catch { return 'node_modules'; } })();

export default defineConfig({
  // 한국어판: GitHub Pages 프로젝트 경로(/TheLongSilence/)에서도 자산이 잡히도록 상대경로로 빌드
  base: './',
  server: {
    host: '0.0.0.0', port: 5173,
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), nm] },
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
  },
});
