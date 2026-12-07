import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppInfo,
  FileEntry,
  ProcInfo,
  ProcSnapshot,
  RunOptions,
  RunResult,
  ServiceStatus,
  Settings,
  StartRequest
} from '../shared/types'

const invoke = <T>(channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args) as Promise<T>

const listen = <T>(channel: string, callback: (payload: T) => void) => {
  const handler = (_event: unknown, payload: T) => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

const api = {
  info: () => invoke<AppInfo>('app:info'),
  setSettings: (settings: Partial<Settings>) => invoke<Settings>('settings:set', settings),
  run: (args: string[], options?: RunOptions) => invoke<RunResult>('cf:run', args, options),
  procStart: (request: StartRequest) => invoke<string>('proc:start', request),
  procStop: (id: string) => invoke<void>('proc:stop', id),
  procRemove: (id: string) => invoke<void>('proc:remove', id),
  procList: () => invoke<ProcSnapshot[]>('proc:list'),
  readFile: (path: string) => invoke<string>('file:read', path),
  writeFile: (path: string, content: string) => invoke<void>('file:write', path, content),
  fileExists: (path: string) => invoke<boolean>('file:exists', path),
  listDir: (path: string) => invoke<FileEntry[]>('dir:list', path),
  removeCert: () => invoke<string>('cert:remove'),
  listLogs: () => invoke<FileEntry[]>('log:list'),
  readLog: (path: string, bytes?: number) => invoke<{ text: string; size: number }>('log:read', path, bytes),
  serviceStatus: () => invoke<ServiceStatus>('service:status'),
  serviceControl: (action: 'start' | 'stop' | 'restart') => invoke<RunResult>('service:control', action),
  writePlist: (content: string) => invoke<RunResult>('plist:write', content),
  fetchLocal: (url: string) => invoke<{ ok: boolean; status: number; body: string }>('metrics:fetch', url),
  reveal: (path: string) => invoke<void>('shell:reveal', path),
  openUrl: (url: string) => invoke<void>('shell:open', url),
  pick: (directory?: boolean) => invoke<string | null>('dialog:pick', directory),
  onProcStarted: (callback: (info: ProcInfo) => void) => listen('proc:started', callback),
  onProcData: (callback: (payload: { id: string; text: string }) => void) => listen('proc:data', callback),
  onProcExit: (callback: (payload: { id: string; code: number }) => void) => listen('proc:exit', callback)
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
