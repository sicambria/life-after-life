export default {
  root: 'src',
  base: './',
  define: { __BUILD_DATE__: JSON.stringify(new Date().toLocaleDateString('sv')) },
  publicDir: '../public',
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 600000 },
}
