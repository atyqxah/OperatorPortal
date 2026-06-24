// esbuild.config.mjs
export default {
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  external: ['@prisma/client/*', 'prisma/*'],
};
