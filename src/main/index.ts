import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, promises as fs } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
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

const home = homedir()
const uid = process.getuid?.() ?? 501
const serviceLabel = 'com.cloudflare.cloudflared'
const plistPath = join(home, 'Library/LaunchAgents', `${serviceLabel}.plist`)
const cloudflaredDir = join(home, '.cloudflared')
const defaultConfigPath = join(cloudflaredDir, 'config.yml')
const allowedRoots = [home, '/etc/cloudflared', '/usr/local/etc/cloudflared', '/opt/homebrew/etc/cloudflared']
const maxOutput = 400_000

let settings: Settings = { binaryPath: '' }
const settingsFile = () => join(app.getPath('userData'), 'settings.json')

const binary = () => {
  if (settings.binaryPath) return settings.binaryPath
  return (
    ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'].map((dir) => join(dir, 'cloudflared')).find(existsSync) ??
    'cloudflared'
  )
}

const buildEnv = (extra?: Record<string, string>) => ({
  ...process.env,
  PATH: ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin', process.env.PATH]
    .filter(Boolean)
    .join(':'),
  ...extra
})

const stripAnsi = (text: string) => text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '')

const execCommand = (command: string, args: string[], options: RunOptions = {}) =>
  new Promise<RunResult>((done) => {
    execFile(
      command,
      args,
      { env: buildEnv(options.env), cwd: options.cwd, timeout: options.timeoutMs ?? 60_000, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const errorCode = (error as { code?: number | string } | null)?.code
        const code = error ? (typeof errorCode === 'number' ? errorCode : -1) : 0
        done({
          code,
          stdout: stripAnsi(stdout),
          stderr: stripAnsi(error && typeof errorCode !== 'number' ? `${stderr}${error.message}` : stderr)
        })
      }
    )
  })

const assertAllowed = (target: string) => {
  const resolved = resolve(target)
  if (!allowedRoots.some((root) => resolved === root || resolved.startsWith(`${root}/`))) {
    throw new Error('Path di luar area yang diizinkan')
  }
  return resolved
}

const broadcast = (channel: string, payload: unknown) =>
  BrowserWindow.getAllWindows().forEach((window) => window.webContents.send(channel, payload))

interface ManagedProc {
  info: ProcInfo
  child: ChildProcess
  output: string
}

const procs = new Map<string, ManagedProc>()

const stopManaged = (entry: ManagedProc) => {
  if (!entry.info.running) return
  entry.child.kill('SIGTERM')
  setTimeout(() => entry.info.running && entry.child.kill('SIGKILL'), 5000)
}

ipcMain.handle('app:info', async (): Promise<AppInfo> => {
  const version = await execCommand(binary(), ['--version'], { timeoutMs: 10_000 })
  return {
    version: version.code === 0 ? version.stdout.trim() : '',
    binary: binary(),
    home,
    platform: process.platform,
    certExists: existsSync(join(cloudflaredDir, 'cert.pem')),
    configPath: defaultConfigPath,
    cloudflaredDir,
    serviceLabel,
    plistPath,
    settings
  }
})

ipcMain.handle('settings:set', async (_event, next: Settings) => {
  settings = { ...settings, ...next }
  await fs.writeFile(settingsFile(), JSON.stringify(settings, null, 2))
  return settings
})

ipcMain.handle('cf:run', (_event, args: string[], options?: RunOptions) => execCommand(binary(), args, options))

ipcMain.handle('proc:start', (_event, request: StartRequest) => {
  const id = randomUUID().slice(0, 8)
  const command =
    request.command === 'brew'
      ? ['/opt/homebrew/bin/brew', '/usr/local/bin/brew'].find(existsSync) ?? 'brew'
      : binary()
  const child = spawn(command, request.args, { env: buildEnv(request.env), cwd: request.cwd })
  const info: ProcInfo = {
    id,
    label: request.label,
    command: request.command ?? 'cloudflared',
    args: request.args,
    startedAt: Date.now(),
    running: true,
    code: null
  }
  const entry: ManagedProc = { info, child, output: '' }
  procs.set(id, entry)
  broadcast('proc:started', info)
  const push = (chunk: Buffer | string) => {
    const text = stripAnsi(chunk.toString())
    entry.output = (entry.output + text).slice(-maxOutput)
    broadcast('proc:data', { id, text })
  }
  child.stdout?.on('data', push)
  child.stderr?.on('data', push)
  child.on('error', (error) => push(`[error] ${error.message}\n`))
  child.on('close', (code) => {
    info.running = false
    info.code = code ?? -1
    broadcast('proc:exit', { id, code: info.code })
  })
  return id
})

ipcMain.handle('proc:stop', (_event, id: string) => {
  const entry = procs.get(id)
  if (entry) stopManaged(entry)
})

ipcMain.handle('proc:remove', (_event, id: string) => {
  const entry = procs.get(id)
  if (entry && !entry.info.running) procs.delete(id)
})

ipcMain.handle('proc:list', (): ProcSnapshot[] =>
  [...procs.values()].map((entry) => ({ info: entry.info, output: entry.output }))
)

ipcMain.handle('file:read', async (_event, target: string) => fs.readFile(assertAllowed(target), 'utf8'))

ipcMain.handle('file:write', async (_event, target: string, content: string) => {
  const resolved = assertAllowed(target)
  if (!['.yml', '.yaml'].includes(extname(resolved))) throw new Error('Hanya file .yml/.yaml yang boleh ditulis')
  if (existsSync(resolved)) await fs.copyFile(resolved, `${resolved}.bak`)
  await fs.mkdir(join(resolved, '..'), { recursive: true })
  await fs.writeFile(resolved, content, 'utf8')
})

ipcMain.handle('file:exists', (_event, target: string) => existsSync(assertAllowed(target)))

ipcMain.handle('dir:list', async (_event, target: string): Promise<FileEntry[]> => {
  const dir = assertAllowed(target)
  if (!existsSync(dir)) return []
  const names = await fs.readdir(dir)
  const entries = await Promise.all(
    names.map(async (name) => {
      const path = join(dir, name)
      const stat = await fs.stat(path)
      return { name, path, size: stat.size, mtime: stat.mtimeMs, isFile: stat.isFile() }
    })
  )
  return entries.sort((a, b) => a.name.localeCompare(b.name))
})

ipcMain.handle('cert:remove', async () => {
  const cert = join(cloudflaredDir, 'cert.pem')
  if (!existsSync(cert)) return ''
  const backup = `${cert}.removed-${Date.now()}`
  await fs.rename(cert, backup)
  return backup
})

ipcMain.handle('log:list', async (): Promise<FileEntry[]> => {
  const candidates: string[] = []
  for (const dir of [join(home, 'Library/Logs'), cloudflaredDir]) {
    if (!existsSync(dir)) continue
    for (const name of await fs.readdir(dir)) {
      if (/cloudflare/i.test(name) || (dir === cloudflaredDir && name.endsWith('.log'))) candidates.push(join(dir, name))
    }
  }
  const entries: FileEntry[] = []
  for (const path of candidates) {
    const stat = await fs.stat(path)
    if (stat.isFile()) entries.push({ name: path.split('/').pop() ?? path, path, size: stat.size, mtime: stat.mtimeMs, isFile: true })
  }
  return entries
})

ipcMain.handle('log:read', async (_event, target: string, bytes = 200_000) => {
  const handle = await fs.open(assertAllowed(target), 'r')
  try {
    const { size } = await handle.stat()
    const length = Math.min(size, bytes)
    const buffer = Buffer.alloc(length)
    await handle.read(buffer, 0, length, size - length)
    return { text: stripAnsi(buffer.toString('utf8')), size }
  } finally {
    await handle.close()
  }
})

ipcMain.handle('service:status', async (): Promise<ServiceStatus> => {
  const result = await execCommand('launchctl', ['print', `gui/${uid}/${serviceLabel}`])
  const pick = (pattern: RegExp) => result.stdout.match(pattern)?.[1]
  return {
    installed: existsSync(plistPath),
    loaded: result.code === 0,
    state: pick(/state = (\S+)/),
    pid: pick(/\bpid = (\d+)/),
    lastExit: pick(/last exit code = (\S+)/),
    runs: pick(/\bruns = (\d+)/),
    plistPath
  }
})

ipcMain.handle('service:control', async (_event, action: 'start' | 'stop' | 'restart') => {
  const target = `gui/${uid}/${serviceLabel}`
  const loaded = (await execCommand('launchctl', ['print', target])).code === 0
  if (action === 'stop') {
    if (!loaded) return { code: 0, stdout: 'Service sudah tidak aktif', stderr: '' }
    return execCommand('launchctl', ['bootout', target])
  }
  if (!loaded) return execCommand('launchctl', ['bootstrap', `gui/${uid}`, plistPath])
  return execCommand('launchctl', action === 'restart' ? ['kickstart', '-k', target] : ['kickstart', target])
})

ipcMain.handle('plist:write', async (_event, content: string) => {
  const temp = join(tmpdir(), `cloudflared-${Date.now()}.plist`)
  await fs.writeFile(temp, content, 'utf8')
  const lint = await execCommand('plutil', ['-lint', temp])
  if (lint.code !== 0) {
    await fs.rm(temp, { force: true })
    return lint
  }
  if (existsSync(plistPath)) await fs.copyFile(plistPath, `${plistPath}.bak`)
  await fs.copyFile(temp, plistPath)
  await fs.rm(temp, { force: true })
  return { code: 0, stdout: 'plist disimpan', stderr: '' }
})

ipcMain.handle('metrics:fetch', async (_event, url: string) => {
  const parsed = new URL(url)
  if (!['127.0.0.1', 'localhost'].includes(parsed.hostname)) throw new Error('Hanya localhost yang diizinkan')
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) })
    return { ok: response.ok, status: response.status, body: await response.text() }
  } catch (error) {
    return { ok: false, status: 0, body: (error as Error).message }
  }
})

ipcMain.handle('shell:reveal', (_event, target: string) => shell.showItemInFolder(assertAllowed(target)))

ipcMain.handle('shell:open', (_event, url: string) => {
  if (/^https?:\/\//.test(url)) return shell.openExternal(url)
})

ipcMain.handle('dialog:pick', async (_event, directory?: boolean) => {
  const result = await dialog.showOpenDialog({ properties: directory ? ['openDirectory'] : ['openFile', 'showHiddenFiles'] })
  return result.canceled ? null : result.filePaths[0]
})

const createWindow = () => {
  const window = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: '#0a0a0b',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env['ELECTRON_RENDERER_URL']) window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else window.loadFile(join(__dirname, '../renderer/index.html'))
}

app.whenReady().then(async () => {
  if (existsSync(settingsFile())) settings = { ...settings, ...JSON.parse(await fs.readFile(settingsFile(), 'utf8')) }
  createWindow()
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow())
})

app.on('before-quit', () => procs.forEach(stopManaged))
app.on('window-all-closed', () => app.quit())
