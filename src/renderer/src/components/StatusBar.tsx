import { IconActivity as Activity, IconAlertTriangle as AlertTriangle, IconCloud as Cloud, IconPlug as Plug, IconPlayerPlay as Play, IconServer as Server, IconTerminal2 as Terminal, IconWorld as Globe } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { useApp, type PageId } from '../lib/app'
import { formatCount } from '../lib/format'

const Item = ({ icon, label, value, tone, page, title }: { icon: ReactNode; label?: string; value: ReactNode; tone?: 'ok' | 'warn' | 'error'; page?: PageId; title?: string }) => {
  const { setPage } = useApp()
  const color = tone === 'ok' ? 'text-ok' : tone === 'warn' ? 'text-warn' : tone === 'error' ? 'text-destructive' : 'text-foreground'
  const content = (
    <>
      <span className="text-muted-foreground [&_svg]:size-3">{icon}</span>
      {label && <span className="text-[var(--ui-text-secondary)]">{label}</span>}
      <span className={`tabular-nums ${color}`}>{value}</span>
    </>
  )
  const className = 'flex h-full shrink-0 items-center gap-1.5 rounded-[3px] px-1.5'
  return page ? (
    <button type="button" title={title} onClick={() => setPage(page)} className={`${className} hover:bg-[var(--ui-control-hover-background)]`}>
      {content}
    </button>
  ) : (
    <div title={title} className={className}>
      {content}
    </div>
  )
}

export const StatusBar = () => {
  const { info, service, tunnels, procs, metrics, history } = useApp()
  const running = procs.filter((entry) => entry.info.running).length
  const connected = tunnels.filter((tunnel) => tunnel.connections?.length).length
  const edge = tunnels.reduce((sum, tunnel) => sum + (tunnel.connections?.length ?? 0), 0)
  const locations = new Set(tunnels.flatMap((tunnel) => (tunnel.connections ?? []).map((connection) => connection.colo_name))).size
  const last = history[0]
  const state = service?.state === 'running' ? 'running' : service?.loaded ? (service.state ?? 'loaded') : service?.installed ? 'stopped' : 'not installed'
  const version = info?.version ? info.version.replace('cloudflared version ', '').split(' ')[0] : null

  return (
    <footer className="no-drag flex h-6 shrink-0 items-center justify-between gap-4 border-t border-[var(--ui-stroke-tertiary)] bg-[var(--ui-bg-sidebar)] px-2 text-[0.6875rem]">
      <div className="flex h-full min-w-0 items-center gap-3">
        <Item page="service" icon={<Server />} label="Service" value={service?.pid ? `${state} · PID ${service.pid}` : state} tone={service?.state === 'running' ? 'ok' : 'warn'} title="launchd service" />
        <Item page="tunnels" icon={<Cloud />} label="Tunnels" value={`${connected}/${tunnels.length}`} tone={connected > 0 ? 'ok' : undefined} title="Connected / total tunnels" />
        <Item page="tunnels" icon={<Plug />} label="Edge" value={`${edge}${locations ? ` · ${locations} loc` : ''}`} title="Edge connections and locations" />
        <Item page="processes" icon={<Terminal />} label="Processes" value={running} tone={running > 0 ? 'ok' : undefined} title="GUI-managed processes running" />
      </div>
      <div className="flex h-full min-w-0 items-center gap-3">
        {metrics ? (
          <>
            <Item page="logs" icon={<Globe />} label="Requests" value={formatCount(metrics.requests)} title={`Metrics at ${metrics.address}`} />
            <Item page="logs" icon={<AlertTriangle />} label="Errors" value={formatCount(metrics.errors)} tone={metrics.errors ? 'error' : undefined} title="Request errors" />
            <Item page="logs" icon={<Activity />} label="HA" value={metrics.haConnections ?? metrics.readyConnections ?? '-'} title="HA connections" />
          </>
        ) : (
          <Item page="logs" icon={<Activity />} value="metrics off" title="No metrics endpoint found. Run cloudflared with --metrics 127.0.0.1:20241" />
        )}
        {last && <Item page="dashboard" icon={<Play />} label="Last" value={`exit ${last.code}`} tone={last.code === 0 ? 'ok' : 'error'} title={`cloudflared ${last.args.join(' ')}`} />}
        <Item page="system" icon={<Cloud />} value={version ? `v${version}` : 'cloudflared not found'} tone={version ? undefined : 'error'} title={info?.binary} />
      </div>
    </footer>
  )
}
