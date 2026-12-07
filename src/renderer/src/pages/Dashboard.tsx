import { Cloud, Play, RefreshCw, Server, Square } from 'lucide-react'
import { api } from '../lib/api'
import { useApp } from '../lib/app'
import { formatCommand, formatTime } from '../lib/format'
import { Badge, Button, Card, EmptyState, NeedLogin, Notice, PageHeader } from '../components/ui'

export const Dashboard = () => {
  const { info, service, tunnels, tunnelsLoading, tunnelsError, reloadTunnels, reloadService, procs, history, setPage, latestVersion, notify } = useApp()
  const running = procs.filter((entry) => entry.info.running)
  const totalConnections = tunnels.reduce((sum, tunnel) => sum + (tunnel.connections?.length ?? 0), 0)

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Ringkasan cloudflared di mesin ini"
        actions={
          <Button
            busy={tunnelsLoading}
            onClick={() => {
              reloadTunnels()
              reloadService()
            }}
          >
            <RefreshCw size={13} /> Refresh
          </Button>
        }
      />
      <NeedLogin />
      {latestVersion && info && !info.version.includes(latestVersion) && (
        <div className="mb-4">
          <Notice tone="info">
            Versi baru tersedia: <b>{latestVersion}</b>. Update dari halaman Sistem.
          </Notice>
        </div>
      )}
      {!info?.version && info && (
        <div className="mb-4">
          <Notice tone="error">Binary cloudflared tidak bisa dijalankan di {info.binary}. Atur path di halaman Sistem.</Notice>
        </div>
      )}
      <div className="mb-6 grid grid-cols-4 gap-4">
        {[
          { label: 'Tunnel', value: tunnels.length, sub: `${tunnels.filter((tunnel) => tunnel.connections?.length).length} terhubung` },
          { label: 'Koneksi edge', value: totalConnections, sub: 'aktif' },
          { label: 'Proses GUI', value: running.length, sub: `${procs.length} total` },
          { label: 'Service launchd', value: service?.state ?? (service?.installed ? 'tidak dimuat' : 'belum ada'), sub: service?.pid ? `PID ${service.pid}` : '-' }
        ].map((item) => (
          <div key={item.label} className="rounded-md bg-card p-4">
            <div className="text-xs text-muted-foreground">{item.label}</div>
            <div className="mt-1 text-2xl font-semibold text-foreground">{item.value}</div>
            <div className="text-xs text-muted-foreground">{item.sub}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-5">
        <Card
          title="Tunnels"
          actions={
            <Button small variant="ghost" className="-mr-2" onClick={() => setPage('tunnels')}>
              Kelola
            </Button>
          }
        >
          {tunnelsError && <Notice tone="error">{tunnelsError}</Notice>}
          {tunnels.length === 0 && !tunnelsError && <EmptyState>Belum ada tunnel</EmptyState>}
          <div>
            {tunnels.map((tunnel) => {
              const connections = tunnel.connections ?? []
              return (
                <div key={tunnel.id} className="flex items-center justify-between border-t border-border/60 py-2.5 first:border-t-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                      <Cloud size={13} className={connections.length ? 'text-midground' : 'text-dim'} />
                      {tunnel.name}
                    </div>
                    <div className="truncate font-mono text-[11px] text-dim">{tunnel.id}</div>
                  </div>
                  <Badge tone={connections.length ? 'ok' : 'neutral'}>{connections.length ? `${connections.length} koneksi` : 'tidak aktif'}</Badge>
                </div>
              )
            })}
          </div>
        </Card>
        <Card
          title="Service launchd"
          actions={
            <Button small variant="ghost" className="-mr-2" onClick={() => setPage('service')}>
              Kelola
            </Button>
          }
        >
          {service ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge tone={service.state === 'running' ? 'ok' : 'neutral'}>{service.state ?? (service.installed ? 'tidak dimuat' : 'belum terpasang')}</Badge>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Runs</span>
                <span className="text-foreground">{service.runs ?? '-'}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Last exit</span>
                <span className="text-foreground">{service.lastExit ?? '-'}</span>
              </div>
              <div className="flex gap-2 pt-2">
                {(['start', 'stop', 'restart'] as const).map((action) => (
                  <Button
                    key={action}
                    small
                    onClick={async () => {
                      const result = await api.serviceControl(action)
                      notify(result.code === 0 ? `Service: ${action} berhasil` : result.stderr, result.code === 0 ? 'ok' : 'error')
                      reloadService()
                    }}
                  >
                    {action === 'start' ? <Play size={12} /> : action === 'stop' ? <Square size={12} /> : <RefreshCw size={12} />}
                    {action}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState>
              <Server className="mx-auto mb-2" size={18} />
              Memuat...
            </EmptyState>
          )}
        </Card>
        <Card title="Riwayat perintah" className="col-span-2">
          {history.length === 0 ? (
            <EmptyState>Belum ada perintah dijalankan</EmptyState>
          ) : (
            <div>
              {history.slice(0, 6).map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-3 border-t border-border/60 py-2 first:border-t-0">
                  <code className="truncate font-mono text-xs text-secondary-foreground">{formatCommand(entry.args)}</code>
                  <div className="flex shrink-0 items-center gap-2 text-xs text-dim">
                    {formatTime(entry.time)}
                    <span className={entry.code === 0 ? 'text-ok' : 'text-destructive'}>exit {entry.code}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
