import { Activity, Cloud, FileCode2, KeyRound, LayoutDashboard, Network, ScrollText, Server, Settings, Terminal, X } from 'lucide-react'
import type { ComponentType } from 'react'
import { useApp, type PageId } from './lib/app'
import { Dashboard } from './pages/Dashboard'
import { TunnelsPage } from './pages/Tunnels'
import { RunPage } from './pages/Run'
import { ConfigPage } from './pages/Config'
import { RoutesPage } from './pages/Routes'
import { AccessPage } from './pages/Access'
import { ServicePage } from './pages/Service'
import { LogsPage } from './pages/Logs'
import { ProcessesPage } from './pages/Processes'
import { SystemPage } from './pages/System'

const pages: { id: PageId; label: string; icon: ComponentType<{ size?: number }>; component: ComponentType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, component: Dashboard },
  { id: 'tunnels', label: 'Tunnels', icon: Cloud, component: TunnelsPage },
  { id: 'run', label: 'Jalankan', icon: Activity, component: RunPage },
  { id: 'config', label: 'Config & Ingress', icon: FileCode2, component: ConfigPage },
  { id: 'routes', label: 'Routes & VNet', icon: Network, component: RoutesPage },
  { id: 'access', label: 'Access', icon: KeyRound, component: AccessPage },
  { id: 'service', label: 'Service', icon: Server, component: ServicePage },
  { id: 'logs', label: 'Logs & Metrics', icon: ScrollText, component: LogsPage },
  { id: 'processes', label: 'Proses', icon: Terminal, component: ProcessesPage },
  { id: 'system', label: 'Sistem', icon: Settings, component: SystemPage }
]

export const App = () => {
  const { page, setPage, info, service, procs, toasts, dismissToast } = useApp()
  const Current = pages.find((item) => item.id === page)?.component ?? Dashboard
  const running = procs.filter((entry) => entry.info.running).length

  return (
    <div className="flex h-full">
      <aside className="drag rule-r flex w-56 shrink-0 flex-col bg-background pt-12">
        <div className="no-drag px-5 pb-1 pt-1">
          <div className="wordmark text-2xl leading-none">Cloudflared</div>
          <div className="mt-2 text-xs text-muted-foreground">Tunnel manager</div>
        </div>
        <div className="art-top mb-4 shrink-0" />
        <div className="relative min-h-0 flex-1">
          <div className="art-bottom" />
          <nav className="no-drag relative z-10 h-full space-y-0.5 overflow-auto px-3">
            {pages.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setPage(id)}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-left text-[13px] transition-colors ${
                  page === id ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon size={13} />
                <span className="flex-1">{label}</span>
                {id === 'processes' && running > 0 && <span className="rounded-sm bg-ok/15 px-1 text-[10px] text-ok">{running}</span>}
              </button>
            ))}
          </nav>
        </div>
        <div className="rule-t no-drag bg-background px-5 py-3">
          <div className="flex items-center gap-1.5 text-xs text-secondary-foreground">
            <span className={`h-1.5 w-1.5 ${service?.state === 'running' ? 'bg-ok' : 'bg-dim'}`} />
            Service {service?.state === 'running' ? 'berjalan' : service?.loaded ? service.state : 'tidak aktif'}
          </div>
          <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground" title={info?.version}>
            {info?.version ? info.version.replace('cloudflared version ', 'v').split(' ')[0] : 'cloudflared tidak ditemukan'}
          </div>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="drag h-12 shrink-0" />
        <div className="flex-1 overflow-auto px-8 pb-8">
          <Current />
        </div>
      </main>
      <div className="fixed bottom-4 right-4 z-50 space-y-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex max-w-sm items-start gap-2 rounded-md border px-3 py-2 text-xs shadow-lg ${
              toast.kind === 'error'
                ? 'border-destructive/40 bg-destructive/15 text-destructive'
                : toast.kind === 'ok'
                  ? 'border-ok/30 bg-ok/10 text-ok'
                  : 'border-border bg-muted text-foreground'
            }`}
          >
            <span className="selectable flex-1 whitespace-pre-wrap break-words">{toast.message}</span>
            <button onClick={() => dismissToast(toast.id)}>
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
