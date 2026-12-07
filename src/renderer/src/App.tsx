import { Activity, Cloud, FileCode2, Globe, KeyRound, LayoutDashboard, Network, ScrollText, Server, Settings, Terminal, X } from 'lucide-react'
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
      <aside className="drag flex w-56 shrink-0 flex-col border-r border-zinc-900 bg-zinc-950 pt-12">
        <div className="no-drag flex items-center gap-2 px-4 pb-4">
          <Globe size={18} className="text-brand" />
          <span className="font-semibold text-zinc-100">Cloudflared GUI</span>
        </div>
        <nav className="no-drag flex-1 space-y-0.5 px-2">
          {pages.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setPage(id)}
              className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
                page === id ? 'bg-brand-soft text-brand' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              <Icon size={15} />
              <span className="flex-1">{label}</span>
              {id === 'processes' && running > 0 && <span className="rounded-full bg-emerald-900 px-1.5 text-[10px] text-emerald-300">{running}</span>}
            </button>
          ))}
        </nav>
        <div className="no-drag border-t border-zinc-900 px-4 py-3 text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${service?.state === 'running' ? 'bg-emerald-500' : 'bg-zinc-600'}`} />
            Service {service?.state === 'running' ? 'berjalan' : service?.loaded ? service.state : 'tidak aktif'}
          </div>
          <div className="mt-1 truncate">{info?.version || 'cloudflared tidak ditemukan'}</div>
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
            className={`flex max-w-sm items-start gap-2 rounded-md border px-3 py-2 shadow-lg ${
              toast.kind === 'error'
                ? 'border-red-900 bg-red-950 text-red-200'
                : toast.kind === 'ok'
                  ? 'border-emerald-900 bg-emerald-950 text-emerald-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200'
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
