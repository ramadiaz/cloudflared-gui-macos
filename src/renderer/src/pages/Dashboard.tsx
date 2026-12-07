import { IconArrowRight as ArrowRight, IconRefresh as RefreshCw } from '@tabler/icons-react'
import { api } from '../lib/api'
import { useApp } from '../lib/app'
import { formatCommand, formatCount, formatTime } from '../lib/format'
import { Badge, Button, EmptyState, NeedLogin, Notice, PageHeader } from '../components/ui'

const Chip = ({ children }: { children: string }) => <span className="rounded-[3px] bg-[var(--ui-bg-primary)] px-1.5 py-0.5 text-[0.6875rem] text-foreground">{children}</span>

const Heading = ({ title, description, onAll }: { title: string; description?: string; onAll?: () => void }) => (
  <div className="mb-4 mt-10 flex items-end justify-between gap-4">
    <div>
      <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      {description && <p className="mt-1 text-[0.8125rem] text-muted-foreground">{description}</p>}
    </div>
    {onAll && (
      <button className="flex items-center gap-1 text-xs text-secondary-foreground hover:text-foreground" onClick={onAll}>
        See all <ArrowRight size={14} />
      </button>
    )}
  </div>
)

export const Dashboard = () => {
  const { info, service, tunnels, tunnelsLoading, tunnelsError, reloadTunnels, reloadService, procs, history, setPage, latestVersion, notify, metrics } = useApp()
  const running = procs.filter((entry) => entry.info.running)
  const connected = tunnels.filter((tunnel) => tunnel.connections?.length)
  const totalConnections = tunnels.reduce((sum, tunnel) => sum + (tunnel.connections?.length ?? 0), 0)
  const locations = new Set(tunnels.flatMap((tunnel) => (tunnel.connections ?? []).map((connection) => connection.colo_name)))
  const serviceRunning = service?.state === 'running'

  const toggleService = async (on: boolean) => {
    const result = await api.serviceControl(on ? 'start' : 'stop')
    notify(result.code === 0 ? `Service ${on ? 'started' : 'stopped'}` : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
    await new Promise((done) => setTimeout(done, 1200))
    reloadService()
    reloadTunnels()
  }

  const tiles = [
    { label: 'Tunnels', value: tunnels.length, sub: `${connected.length} connected`, tone: 'tile-cool', page: 'tunnels' as const },
    { label: 'Edge connections', value: totalConnections, sub: locations.size ? `${locations.size} locations` : 'none active', tone: 'tile-ok', page: 'tunnels' as const },
    { label: 'GUI processes', value: running.length, sub: `${procs.length} total`, tone: 'tile-cool', page: 'processes' as const },
    { label: 'Requests', value: metrics ? formatCount(metrics.requests) : '-', sub: metrics ? `${formatCount(metrics.errors)} errors` : 'metrics off', tone: 'tile-cool', page: 'logs' as const }
  ]

  return (
    <div>
      <PageHeader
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
            New version available: <b>{latestVersion}</b>.{' '}
            <button className="underline" onClick={() => setPage('system')}>
              Update from System
            </button>
          </Notice>
        </div>
      )}
      {!info?.version && info && (
        <div className="mb-4">
          <Notice tone="error">The cloudflared binary cannot run at {info.binary}. Set the path on the System page.</Notice>
        </div>
      )}

      <section className="tile tile-hero relative flex min-h-44 flex-col justify-between overflow-hidden p-5" style={{ ['--tile-tint' as string]: serviceRunning ? '#55a583' : '#cf806d' }}>
        <div className="art-hero pointer-events-none absolute inset-y-0 right-0 w-72 opacity-70" />
        <div className="relative">
          <div className="text-xs text-[var(--ui-text-secondary)]">cloudflared + launchd</div>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-foreground">{serviceRunning ? 'Tunnel service is running' : service?.installed ? 'Tunnel service is stopped' : 'No tunnel service installed'}</div>
          <p className="mt-2 max-w-xl text-[0.8125rem] text-[var(--ui-text-secondary)]">
            {serviceRunning
              ? `Serving ${connected.length} of ${tunnels.length} tunnels over ${totalConnections} edge connections${locations.size ? ` in ${[...locations].join(', ')}` : ''}.`
              : 'Start the service to keep your tunnels connected in the background, or run one from the Tunnels page.'}
          </p>
        </div>
        <div className="relative mt-6 flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {info?.version && <Chip>{`v${info.version.replace('cloudflared version ', '').split(' ')[0]}`}</Chip>}
            {service?.pid && <Chip>{`PID ${service.pid}`}</Chip>}
            {service?.runs && <Chip>{`${service.runs} runs`}</Chip>}
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-[0.8125rem] text-foreground">
            {serviceRunning ? 'On' : 'Off'}
            <input type="checkbox" checked={serviceRunning} disabled={!service?.installed} onChange={(event) => toggleService(event.target.checked)} />
          </label>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-4 gap-5">
        {tiles.map((item) => (
          <button key={item.label} className={`tile ${item.tone} p-4 text-left`} onClick={() => setPage(item.page)}>
            <div className="text-xs text-muted-foreground">{item.label}</div>
            <div className="mt-3 text-2xl font-semibold tracking-tight text-foreground">{item.value}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">{item.sub}</div>
          </button>
        ))}
      </div>

      <Heading title="Tunnels" description="Your Cloudflare tunnels and their live connections." onAll={() => setPage('tunnels')} />
      {tunnelsError && <Notice tone="error">{tunnelsError}</Notice>}
      {tunnels.length === 0 && !tunnelsError && <EmptyState>No tunnels yet</EmptyState>}
      <div className="grid grid-cols-4 gap-5">
        {tunnels.map((tunnel) => {
          const connections = tunnel.connections ?? []
          const places = [...new Set(connections.map((connection) => connection.colo_name))]
          const isDeleted = !tunnel.deleted_at.startsWith('0001')
          return (
            <button key={tunnel.id} className={`tile ${connections.length ? 'tile-ok' : ''} flex min-h-44 flex-col p-5 text-left`} onClick={() => setPage('tunnels')}>
              <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
                <span>{places.length ? places.join(', ') : 'Offline'}</span>
                <span className={`size-1.5 rounded-full ${connections.length ? 'bg-ok' : 'bg-dim'}`} />
              </div>
              <div className="mt-4 text-base font-semibold leading-6 text-foreground">{tunnel.name}</div>
              <div className="selectable mt-2 w-full truncate font-mono text-[0.6875rem] leading-4 text-[var(--ui-text-secondary)]" title={tunnel.id}>{tunnel.id}</div>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                {isDeleted ? <Badge tone="error">deleted</Badge> : <Chip>{connections.length ? `${connections.length} connections` : 'inactive'}</Chip>}
                <Chip>{formatTime(tunnel.created_at).split(',')[0]}</Chip>
              </div>
            </button>
          )
        })}
      </div>

      <Heading title="Command history" description="Recent cloudflared commands run from this app." />
      {history.length === 0 ? (
        <EmptyState>No commands run yet</EmptyState>
      ) : (
        <div className="grid grid-cols-2 gap-5">
          {history.slice(0, 6).map((entry) => (
            <div key={entry.id} className="tile tile-hover flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <code className="block truncate font-mono text-xs text-secondary-foreground">{formatCommand(entry.args)}</code>
                <div className="mt-1 text-[0.6875rem] text-muted-foreground">{formatTime(entry.time)}</div>
              </div>
              <span className={`shrink-0 text-xs ${entry.code === 0 ? 'text-ok' : 'text-destructive'}`}>exit {entry.code}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
