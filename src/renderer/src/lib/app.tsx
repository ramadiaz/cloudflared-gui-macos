import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppInfo, ProcSnapshot, RunOptions, RunResult, ServiceStatus, StartRequest, Tunnel } from '../../../shared/types'
import { api } from './api'
import { cleanLog, parseMetrics } from './format'

export type PageId = 'dashboard' | 'tunnels' | 'run' | 'config' | 'routes' | 'access' | 'service' | 'logs' | 'processes' | 'system'

export interface HistoryEntry {
  id: number
  args: string[]
  code: number
  output: string
  time: number
}

export interface LiveMetrics {
  address: string
  ready: boolean
  readyConnections: number | null
  requests: number | null
  errors: number | null
  concurrent: number | null
  haConnections: number | null
}

export interface Toast {
  id: number
  message: string
  kind: 'ok' | 'error' | 'info'
}

interface AppState {
  info: AppInfo | null
  reloadInfo: () => Promise<void>
  page: PageId
  setPage: (page: PageId) => void
  latestVersion: string
  exec: (args: string[], options?: RunOptions) => Promise<RunResult>
  history: HistoryEntry[]
  clearHistory: () => void
  tunnels: Tunnel[]
  tunnelsError: string
  tunnelsLoading: boolean
  reloadTunnels: () => Promise<void>
  service: ServiceStatus | null
  reloadService: () => Promise<void>
  metrics: LiveMetrics | null
  procs: ProcSnapshot[]
  startProc: (request: StartRequest, openPage?: boolean) => Promise<string>
  stopProc: (id: string) => Promise<void>
  removeProc: (id: string) => Promise<void>
  selectedProc: string
  setSelectedProc: (id: string) => void
  toasts: Toast[]
  notify: (message: string, kind?: Toast['kind']) => void
  dismissToast: (id: number) => void
}

const AppContext = createContext<AppState | null>(null)

export const useApp = () => {
  const state = useContext(AppContext)
  if (!state) throw new Error('AppProvider is not mounted')
  return state
}

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [page, setPage] = useState<PageId>('dashboard')
  const [latestVersion, setLatestVersion] = useState('')
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [tunnels, setTunnels] = useState<Tunnel[]>([])
  const [tunnelsError, setTunnelsError] = useState('')
  const [tunnelsLoading, setTunnelsLoading] = useState(false)
  const [service, setService] = useState<ServiceStatus | null>(null)
  const [metrics, setMetrics] = useState<LiveMetrics | null>(null)
  const [procs, setProcs] = useState<ProcSnapshot[]>([])
  const [selectedProc, setSelectedProc] = useState('')
  const [toasts, setToasts] = useState<Toast[]>([])
  const counter = useRef(0)

  const dismissToast = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), [])

  const notify = useCallback(
    (message: string, kind: Toast['kind'] = 'info') => {
      const id = ++counter.current
      setToasts((current) => [...current, { id, message, kind }])
      setTimeout(() => dismissToast(id), kind === 'error' ? 8000 : 3500)
    },
    [dismissToast]
  )

  const reloadInfo = useCallback(async () => setInfo(await api.info()), [])

  const exec = useCallback(async (args: string[], options?: RunOptions) => {
    const raw = await api.run(args, options)
    const outdated = raw.stderr.match(/is outdated\. We recommend upgrading it to (\d[\d.]*\d)/)
    if (outdated) setLatestVersion(outdated[1])
    const result = { ...raw, stderr: cleanLog(raw.stderr) }
    setHistory((current) =>
      [
        {
          id: ++counter.current,
          args,
          code: result.code,
          output: [result.stdout.trim(), result.stderr].filter(Boolean).join('\n'),
          time: Date.now()
        },
        ...current
      ].slice(0, 100)
    )
    return result
  }, [])

  const reloadTunnels = useCallback(async () => {
    setTunnelsLoading(true)
    const result = await exec(['tunnel', 'list', '-o', 'json'])
    if (result.code === 0) {
      try {
        setTunnels((JSON.parse(result.stdout.trim() || 'null') as Tunnel[] | null) ?? [])
        setTunnelsError('')
      } catch {
        setTunnelsError(result.stdout || result.stderr)
      }
    } else {
      setTunnelsError(result.stderr || result.stdout)
    }
    setTunnelsLoading(false)
  }, [exec])

  const reloadService = useCallback(async () => setService(await api.serviceStatus()), [])

  const reloadMetrics = useCallback(async () => {
    const configured = info ? (await api.readFile(info.configPath).catch(() => '')).match(/^metrics:\s*['"]?([^\s'"]+)/m)?.[1] : undefined
    const candidates = configured ? [configured] : Array.from({ length: 6 }, (_, index) => `127.0.0.1:${20241 + index}`)
    for (const address of candidates) {
      const ready = await api.fetchLocal(`http://${address}/ready`)
      if (ready.status === 0) continue
      const body = await api.fetchLocal(`http://${address}/metrics`)
      const parsed = parseMetrics(body.ok ? body.body : '')
      let readyConnections: number | null = null
      try {
        readyConnections = (JSON.parse(ready.body) as { readyConnections?: number }).readyConnections ?? null
      } catch {
        readyConnections = null
      }
      setMetrics({
        address,
        ready: ready.ok,
        readyConnections,
        requests: parsed.requests,
        errors: parsed.errors,
        concurrent: parsed.concurrent,
        haConnections: parsed.haConnections
      })
      return
    }
    setMetrics(null)
  }, [info])

  const startProc = useCallback(
    async (request: StartRequest, openPage = true) => {
      const id = await api.procStart(request)
      setSelectedProc(id)
      if (openPage) setPage('processes')
      return id
    },
    []
  )

  const stopProc = useCallback((id: string) => api.procStop(id), [])

  const removeProc = useCallback(async (id: string) => {
    await api.procRemove(id)
    setProcs((current) => current.filter((entry) => entry.info.id !== id))
  }, [])

  useEffect(() => {
    reloadInfo()
    reloadTunnels()
    reloadService()
    api.procList().then(setProcs)
    const offStarted = api.onProcStarted((started) =>
      setProcs((current) => [...current.filter((entry) => entry.info.id !== started.id), { info: started, output: '' }])
    )
    const offData = api.onProcData(({ id, text }) =>
      setProcs((current) => current.map((entry) => (entry.info.id === id ? { ...entry, output: (entry.output + text).slice(-400_000) } : entry)))
    )
    const offExit = api.onProcExit(({ id, code }) =>
      setProcs((current) => current.map((entry) => (entry.info.id === id ? { ...entry, info: { ...entry.info, running: false, code } } : entry)))
    )
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        reloadService()
        reloadTunnels()
      }
    }, 20000)
    return () => {
      offStarted()
      offData()
      offExit()
      clearInterval(timer)
    }
  }, [reloadInfo, reloadTunnels, reloadService])

  useEffect(() => {
    if (!info) return
    reloadMetrics()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reloadMetrics()
    }, 5000)
    return () => clearInterval(timer)
  }, [info, reloadMetrics])

  return (
    <AppContext.Provider
      value={{
        info,
        reloadInfo,
        page,
        setPage,
        latestVersion,
        exec,
        history,
        clearHistory: () => setHistory([]),
        tunnels,
        tunnelsError,
        tunnelsLoading,
        reloadTunnels,
        service,
        reloadService,
        metrics,
        procs,
        startProc,
        stopProc,
        removeProc,
        selectedProc,
        setSelectedProc,
        toasts,
        notify,
        dismissToast
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export const useExec = () => {
  const { exec } = useApp()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<(RunResult & { args: string[] }) | null>(null)

  const execute = useCallback(
    async (args: string[], options?: RunOptions) => {
      setBusy(true)
      const outcome = await exec(args, options)
      setResult({ ...outcome, args })
      setBusy(false)
      return outcome
    },
    [exec]
  )

  return { busy, result, execute, clear: () => setResult(null) }
}
