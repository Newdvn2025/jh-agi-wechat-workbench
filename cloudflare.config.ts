export default {
  worker: {
    name: 'paperroom-wx',
    compatibilityDate: '2026-12-08',
    entrypoint: './server/cloudflare-auth.js',
    domains: ['wx.superqiang.com'],
    workersDev: false,
    previewUrls: false,
    env: {
      ASSETS: { type: 'assets' },
      OTP_SEND_LIMIT: { type: 'rate-limit', namespace: '832904', simple: { limit: 5, period: 60 } },
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: true,
    },
  },
};
