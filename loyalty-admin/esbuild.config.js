// esbuild.config.js
module.exports = {
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  external: ['./node_modules/@prisma/client/**/*', './node_modules/prisma/**/*'],
};
