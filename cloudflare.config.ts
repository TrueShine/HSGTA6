// Assets and the single live driving room share the same origin.
export default {
  worker: {
    name: 'hsgta6',
    entrypoint: './worker/index.js',
    compatibilityDate: '2026-12-27',
    domains: ['hsgta6.j1n.uk'],
    assets: { runWorkerFirst: ['/online/*'] },
    env: {
      ASSETS: { type: 'assets' },
      ROOMS: { type: 'durable-object', worker: 'hsgta6', exportName: 'DriveRoom' }
    },
    exports: { DriveRoom: { type: 'durable-object', storage: 'sqlite' } },
    observability: { enabled: true, traces: { enabled: true } }
  }
}
