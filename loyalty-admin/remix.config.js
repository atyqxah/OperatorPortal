/** @type {import('@remix-run/dev').AppConfig} */

module.exports = {
  ignoredRouteFiles: ['**/.*', '**/*.test.js', '**/*.spec.js', '**/README.md'],
  appDirectory: 'app',
  serverPlatform: 'node',
  serverBuildTarget: 'node-cjs',
  serverDependenciesToBundle: [
    // ESM-only / deep imports
    /^remix-utils(\/.*)?$/,
    // AntD and friends often resolve via subpaths in Node
    /^antd(\/.*)?$/,
    /^@ant-design\/.*/,
    /^rc-.*$/,
    'rc-util',
  ],
  assetsBuildDirectory: 'public/build',
  serverBuildPath: 'build/index.js',
  publicPath: '/build/',
  serverModuleFormat: 'cjs',
  browserNodeBuiltinsPolyfill: {
    modules: {
      crypto: true,
      url: true,
      util: true,
      buffer: true,
      stream: true,
      events: true,
      path: true,
      querystring: true,
      fs: true,
      os: true,
      module: true,
      process: true,
      child_process: true,
      async_hooks: true,
      'fs/promises': true,
    },
  },
  future: {
    v3_fetcherPersist: true,
    v3_relativeSplatPath: true,
    v3_throwAbortReason: true,
    v3_lazyRouteDiscovery: true,
    v3_singleFetch: true,
  },
  // This is the folder where the routes are defined
  routes: async defineRoutes => {
    return defineRoutes(route => {
      // API routes
      route('/api/brands', 'routes/api/brands.ts');
      route('/api/customers', 'routes/api/customers.ts');
      route('/api/operator/auth', 'routes/api/operator.auth.ts');
      route('/api/order', 'routes/api/order.ts');
      route('/api/user/activity', 'routes/api/user-activity.ts');
      route('/api/verify/2fa/auth', 'routes/api/verify.2fa.auth.ts');
      route('/api/user/details', 'routes/api/user.details.ts');
      route('/api/wallet-history', 'routes/api/wallet-history.ts');
      route('/api/customer_care', 'routes/api/customer_care.ts');
      route('/api/scancode', 'routes/api/scancode.ts');
      route('/api/fraud_detection', 'routes/api/fraud_detection.ts');
      // Receipt API routes
      route('/api/receipt', 'routes/api/receipt/index.ts');
      route('/api/receipt/reject', 'routes/api/receipt/reject.ts');
      route('/api/receipt/validate', 'routes/api/receipt/validate.ts');
      route(
        '/api/receipt/revertApproveToPending',
        'routes/api/receipt/revertApproveToPending.ts'
      );
      route(
        '/api/receipt/revertRejectToPending',
        'routes/api/receipt/revertRejectToPending.ts'
      );
      route('/api/receipt/deactivate', 'routes/api/receipt/deactivate.ts');
      route('/api/receipt/addSKUAlias', 'routes/api/receipt/addSKUAlias.ts');
      route('/api/order/createPosLajuOrder', 'routes/api/order/createPosLajuOrder.ts');
      route('/api/order/getItemDelivery', 'routes/api/order/getItemDelivery.ts');
      route('/api/order/getAllWaybills', 'routes/api/order/getAllWaybills.ts');
      route('/api/order/postcode', 'routes/api/order/postcode.ts');

      // Root and special routes
      route('/', 'routes/_index.tsx');
      route('/403', 'routes/403.tsx');
      route('/rewards/transfer', 'routes/rewards.transfer.tsx');

      // Campaign routes
      route('/campaign/select', 'routes/campaign/select.jsx');
      route(
        '/campaign/receipt/validation/:id',
        'routes/campaign/receipt.validation.$id.jsx'
      );

      // dynamic content route
      route('/api/dynamic-content', 'routes/api/dynamic-content.js');

      // reward folder routes

      // Reward routes
      route('/reward/add', 'routes/reward/add.jsx');
      route('/reward/edit', 'routes/reward/edit.jsx');
      route('/reward/instance/add', 'routes/reward/instance.add.jsx');
      route('/reward/update/unused/voucher', 'routes/reward/update.unused.voucher.jsx');

      // Settings routes
      route('/settings/brands', 'routes/settings/brands.tsx');
      route('/settings/pointshop', 'routes/settings/pointshop.tsx');
      route('/settings/rewards', 'routes/settings/rewards.tsx');
      route('/settings/code/generator', 'routes/settings/code/generator.tsx');
      route('/settings/code/generator/add', 'routes/settings/code/generator.add.tsx');

      // Pointshop routes
      route('/pointshop/add', 'routes/pointshop/add.jsx');
      route('/pointshop/edit', 'routes/pointshop/edit.jsx');

      // Customers routes
      route('/customers', 'routes/customers/index.jsx');
      route('/customers/customer/:id', 'routes/customers/customer.$id.jsx');
      route('/customers/customer/report', 'routes/customers/customer.report.jsx');
      route('/customers/fraud-detections', 'routes/customers/fraud_detections.jsx');
      route('/customers/fraud-detection/:id', 'routes/customers/fraud_detection.$id.jsx');

      // Brands routes
      route('/brands/addbrand', 'routes/brands/addbrand.jsx');
      route('/brands/format/add', 'routes/brands/format.add.jsx');

      // Poslaju delivery
      route('/item/delivery/management', 'routes/item.delivery/management.jsx');
      route('/item/delivery/manual', 'routes/item.delivery/manual.jsx');

      // Token management
      route('/token/management', 'routes/token.management/index.tsx');

      // Retailer routes
      route('/retailer/add', 'routes/retailer/add.jsx');
      route('/retailer/edit', 'routes/retailer/edit.jsx');
      route('/retailer/user/add', 'routes/retailer/user/add.jsx');
    });
  },
};
