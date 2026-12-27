// Static assets only. The active Cloudflare account is selected by the deployer.
export default {
  worker: {
    name: 'hsgta6',
    compatibilityDate: '2026-12-27',
    domains: ['hsgta6.j1n.uk'],
    observability: { enabled: true, traces: { enabled: true } }
  }
}
