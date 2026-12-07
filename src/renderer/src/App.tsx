import { IconActivity as Activity, IconChevronRight as ChevronRight, IconCloud as Cloud, IconFileCode2 as FileCode2, IconKey as KeyRound, IconLayoutDashboard as LayoutDashboard, IconNetwork as Network, IconPlayerPlay as Play, IconServer as Server, IconSettings as Settings, IconTerminal2 as Terminal, IconX as X } from '@tabler/icons-react'
import type { ComponentType } from 'react'
import { useApp, type PageId } from './lib/app'
import { StatusBar } from './components/StatusBar'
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

const groups: { id: PageId; label: string; icon: ComponentType<{ size?: number }>; component: ComponentType }[][] = [
  [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, component: Dashboard },
    { id: 'tunnels', label: 'Tunnels', icon: Cloud, component: TunnelsPage },
    { id: 'run', label: 'Run', icon: Play, component: RunPage },
    { id: 'processes', label: 'Processes', icon: Terminal, component: ProcessesPage }
  ],
  [
    { id: 'config', label: 'Config & Ingress', icon: FileCode2, component: ConfigPage },
    { id: 'routes', label: 'Routes & VNet', icon: Network, component: RoutesPage },
    { id: 'access', label: 'Access', icon: KeyRound, component: AccessPage }
  ],
  [
    { id: 'service', label: 'Service', icon: Server, component: ServicePage },
    { id: 'logs', label: 'Logs & Metrics', icon: Activity, component: LogsPage },
    { id: 'system', label: 'System', icon: Settings, component: SystemPage }
  ]
]

const pages = groups.flat()

export const App = () => {
  const { page, setPage, procs, toasts, dismissToast } = useApp()
  const current = pages.find((item) => item.id === page) ?? pages[0]
  const Current = current.component
  const running = procs.filter((entry) => entry.info.running).length

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1">
      <aside className="drag flex w-[14.8125rem] shrink-0 flex-col bg-[var(--ui-bg-sidebar)] pt-12">
        <div className="no-drag px-5 pb-1 pt-1">
          <div className="wordmark text-2xl leading-none">Cloudflared</div>
          <div className="mt-2 text-xs text-muted-foreground">Tunnel manager</div>
        </div>
        <div className="art-top mb-3 shrink-0" />
        <div className="relative min-h-0 flex-1">
          <div className="art-bottom" />
          <nav className="no-drag relative z-10 flex h-full flex-col gap-0.5 overflow-auto px-2.5 pb-3">
          {groups.map((group, index) => (
            <div key={index} className={`flex flex-col gap-0.5 ${index > 0 ? 'mt-2.5' : ''}`}>
              {group.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setPage(id)}
                  className={`flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-[0.8125rem] transition-colors ${
                    page === id ? 'bg-[var(--ui-bg-tertiary)] text-foreground' : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-control-hover-background)] hover:text-foreground'
                  }`}
                >
                  <Icon size={16} />
                  <span className="flex-1 truncate">{label}</span>
                  {id === 'processes' && running > 0 && <span className="rounded-[3px] bg-ok/15 px-1 text-[0.625rem] text-ok">{running}</span>}
                </button>
              ))}
            </div>
          ))}
          </nav>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="drag flex h-12 shrink-0 items-center gap-2 px-[clamp(1.25rem,4vw,4rem)] text-xs">
          <span className="text-muted-foreground">Cloudflared</span>
          <ChevronRight size={12} className="text-dim" />
          <span className="text-foreground">{current.label}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-[clamp(1.25rem,4vw,4rem)] pb-24 pt-4">
          <div className="mx-auto max-w-[75rem]">
            <Current />
          </div>
        </div>
      </main>
      </div>
      <StatusBar />
      <div className="fixed bottom-10 right-4 z-50 space-y-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex max-w-sm items-start gap-2 rounded-lg px-3 py-2 text-xs shadow-md backdrop-blur-md ${
              toast.kind === 'error'
                ? 'bg-destructive/15 text-destructive'
                : toast.kind === 'ok'
                  ? 'bg-ok/12 text-ok'
                  : 'border border-border bg-popover text-foreground'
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
