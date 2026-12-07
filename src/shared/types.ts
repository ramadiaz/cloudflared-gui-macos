export interface RunResult {
  code: number
  stdout: string
  stderr: string
}

export interface RunOptions {
  env?: Record<string, string>
  cwd?: string
  timeoutMs?: number
}

export interface StartRequest {
  args: string[]
  label: string
  command?: 'cloudflared' | 'brew'
  env?: Record<string, string>
  cwd?: string
}

export interface ProcInfo {
  id: string
  label: string
  command: string
  args: string[]
  startedAt: number
  running: boolean
  code: number | null
}

export interface ProcSnapshot {
  info: ProcInfo
  output: string
}

export interface AppInfo {
  version: string
  binary: string
  home: string
  platform: string
  certExists: boolean
  configPath: string
  cloudflaredDir: string
  serviceLabel: string
  plistPath: string
  settings: Settings
}

export interface Settings {
  binaryPath: string
}

export interface ServiceStatus {
  installed: boolean
  loaded: boolean
  state?: string
  pid?: string
  lastExit?: string
  runs?: string
  plistPath: string
}

export interface FileEntry {
  name: string
  path: string
  size: number
  mtime: number
  isFile: boolean
}

export interface Tunnel {
  id: string
  name: string
  created_at: string
  deleted_at: string
  connections: {
    colo_name: string
    id: string
    is_pending_reconnect: boolean
    origin_ip: string
    opened_at: string
  }[] | null
}

export interface TunnelInfo {
  id: string
  name: string
  createdAt: string
  conns: {
    id: string
    features: string[] | null
    version: string
    arch: string
    run_at: string
    conns: { colo_name: string; id: string; origin_ip: string; opened_at: string; is_pending_reconnect: boolean }[] | null
  }[] | null
}
