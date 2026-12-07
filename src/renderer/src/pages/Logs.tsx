import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconPlayerPause as Pause, IconPlayerPlay as Play, IconRefresh as RefreshCw } from '@tabler/icons-react'
import type { FileEntry } from '../../../shared/types'
import { api } from '../lib/api'
import { useApp } from '../lib/app'
import { formatBytes, formatTime, parseMetrics } from '../lib/format'
import { Badge, Button, Card, EmptyState, Field, inputClass, LogView, Notice, PageHeader, Tabs, TunnelSelect, inputBase, Banner } from '../components/ui'

const FileLogs = () => {
  const [files, setFiles] = useState<FileEntry[]>([])
  const [selected, setSelected] = useState('')
  const [text, setText] = useState('')
  const [size, setSize] = useState(0)
  const [filter, setFilter] = useState('')
  const [live, setLive] = useState(true)
  const [bytes, setBytes] = useState(200_000)

  useEffect(() => {
    api.listLogs().then((list) => {
      setFiles(list)
      if (list[0]) setSelected((current) => current || list[0].path)
    })
  }, [])

  const load = useCallback(async () => {
    if (!selected) return
    const result = await api.readLog(selected, bytes)
    setText(result.text)
    setSize(result.size)
  }, [selected, bytes])

  useEffect(() => {
    load()
    if (!live) return
    const timer = setInterval(load, 2000)
    return () => clearInterval(timer)
  }, [load, live])

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <select className={`${inputBase} w-full max-w-sm`} value={selected} onChange={(event) => setSelected(event.target.value)}>
          {files.map((file) => (
            <option key={file.path} value={file.path}>
              {file.name} ({formatBytes(file.size)})
            </option>
          ))}
        </select>
        <select className={`${inputBase} w-36`} value={bytes} onChange={(event) => setBytes(Number(event.target.value))}>
          <option value={50_000}>Last 50 KB</option>
          <option value={200_000}>Last 200 KB</option>
          <option value={1_000_000}>Last 1 MB</option>
        </select>
        <input className={inputClass} placeholder="Filter text..." value={filter} onChange={(event) => setFilter(event.target.value)} />
        <Button onClick={() => setLive(!live)}>
          {live ? <Pause size={13} /> : <Play size={13} />}
          {live ? 'Live' : 'Paused'}
        </Button>
        <Button onClick={load}>
          <RefreshCw size={13} />
        </Button>
      </div>
      {files.length === 0 ? <EmptyState>No cloudflared log files found in ~/Library/Logs or ~/.cloudflared</EmptyState> : <LogView text={text} filter={filter} height="h-[560px]" follow={live} />}
      {selected && <div className="text-[11px] text-dim">{selected} · {formatBytes(size)}</div>}
    </div>
  )
}

const RemoteTail = () => {
  const { startProc, tunnels } = useApp()
  const [tunnel, setTunnel] = useState('')
  const [connector, setConnector] = useState('')
  const [level, setLevel] = useState('debug')
  const [events, setEvents] = useState<string[]>([])
  const [sample, setSample] = useState('1')
  const [json, setJson] = useState(false)
  const [token, setToken] = useState('')
  const toggle = (event: string) => setEvents((current) => (current.includes(event) ? current.filter((item) => item !== event) : [...current, event]))
  const args = [
    'tail',
    '--level', level,
    ...events.flatMap((event) => ['--event', event]),
    ...(sample !== '1' ? ['--sample', sample] : []),
    ...(connector ? ['--connector-id', connector] : []),
    ...(json ? ['--output', 'json'] : []),
    ...(token ? ['--token', token] : []),
    ...(!token && tunnel ? [tunnels.find((item) => item.name === tunnel)?.id ?? tunnel] : [])
  ]
  return (
    <Card title="cloudflared tail (stream logs from a remote connector)">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tunnel">
            <TunnelSelect value={tunnel} onChange={setTunnel} allowEmpty />
          </Field>
          <Field label="Connector ID (optional)">
            <input className={inputClass} value={connector} onChange={(event) => setConnector(event.target.value)} />
          </Field>
          <Field label="Level">
            <select className={inputClass} value={level} onChange={(event) => setLevel(event.target.value)}>
              {['debug', 'info', 'warn', 'error'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Sample (0.0 - 1.0)">
            <input className={inputClass} value={sample} onChange={(event) => setSample(event.target.value)} />
          </Field>
          <Field label="Management token (optional)">
            <input className={inputClass} type="password" value={token} onChange={(event) => setToken(event.target.value)} />
          </Field>
        </div>
        <div className="flex items-center gap-4 text-secondary-foreground">
          <span className="text-muted-foreground">Event:</span>
          {['cloudflared', 'http', 'tcp', 'udp'].map((event) => (
            <label key={event} className="flex items-center gap-1.5">
              <input type="checkbox"  checked={events.includes(event)} onChange={() => toggle(event)} />
              {event}
            </label>
          ))}
          <label className="flex cursor-pointer flex-row-reverse items-center justify-between gap-4 py-2 text-[0.8125rem] text-foreground">
            <input type="checkbox"  checked={json} onChange={(event) => setJson(event.target.checked)} />
            Output JSON
          </label>
        </div>
        <Button variant="primary" disabled={!tunnel && !token} onClick={() => startProc({ args, label: `tail ${tunnel || 'token'}` })}>
          <Play size={13} /> Start stream
        </Button>
        <p className="text-[11px] text-dim">Output appears on the Processes page. Needs a login (cert.pem) or a management token.</p>
      </div>
    </Card>
  )
}

const MetricsView = () => {
  const { info } = useApp()
  const [address, setAddress] = useState('127.0.0.1:20241')
  const [state, setState] = useState<{ ready: string; health: string; metrics: string; error: string }>({ ready: '', health: '', metrics: '', error: '' })
  const [auto, setAuto] = useState(true)
  const [scan, setScan] = useState('')
  const [filter, setFilter] = useState('')

  useEffect(() => {
    if (!info) return
    api
      .readFile(info.configPath)
      .then((content) => {
        const found = content.match(/^metrics:\s*['"]?([^\s'"]+)/m)?.[1]
        if (found) setAddress(found)
      })
      .catch(() => undefined)
  }, [info])

  const load = useCallback(async () => {
    const base = `http://${address}`
    const [ready, health, metrics] = await Promise.all([api.fetchLocal(`${base}/ready`), api.fetchLocal(`${base}/healthcheck`), api.fetchLocal(`${base}/metrics`)])
    setState({
      ready: ready.ok ? ready.body : `HTTP ${ready.status} ${ready.body}`,
      health: health.ok ? health.body : `HTTP ${health.status}`,
      metrics: metrics.ok ? metrics.body : '',
      error: ready.status === 0 ? `Cannot connect to ${address}. Make sure the tunnel runs with --metrics ${address}.` : ''
    })
  }, [address])

  useEffect(() => {
    load()
    if (!auto) return
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [load, auto])

  const findPort = async () => {
    setScan('Scanning 20241-20245...')
    for (let port = 20241; port <= 20250; port++) {
      const result = await api.fetchLocal(`http://127.0.0.1:${port}/ready`)
      if (result.status > 0) {
        setAddress(`127.0.0.1:${port}`)
        setScan(`Found on port ${port}`)
        return
      }
    }
    setScan('Not found. Run the tunnel with --metrics 127.0.0.1:20241')
  }

  const parsed = useMemo(() => parseMetrics(state.metrics), [state.metrics])
  const readyJson = useMemo(() => {
    try {
      return JSON.parse(state.ready) as { status: number; readyConnections: number; connectorId: string }
    } catch {
      return null
    }
  }, [state.ready])

  return (
    <div>
      <div className="flex items-end gap-2">
        <div className="w-72">
          <Field label="Metrics address">
            <input className={inputClass} value={address} onChange={(event) => setAddress(event.target.value)} />
          </Field>
        </div>
        <Button onClick={findPort}>Auto-detect</Button>
        <Button onClick={load}>
          <RefreshCw size={13} />
        </Button>
        <label className="flex cursor-pointer flex-row-reverse items-center justify-between gap-4 py-2 text-[0.8125rem] text-foreground">
          <input type="checkbox"  checked={auto} onChange={(event) => setAuto(event.target.checked)} />
          Auto 5s
        </label>
        {scan && <span className="pb-2 text-xs text-muted-foreground">{scan}</span>}
      </div>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <div className="grid grid-cols-4 gap-3">
        {[
          ['Ready', readyJson ? (readyJson.status === 200 ? 'ready' : String(readyJson.status)) : state.ready || '-'],
          ['Ready connections', readyJson?.readyConnections ?? '-'],
          ['HA connections', parsed.haConnections ?? '-'],
          ['Total requests', parsed.requests ?? '-'],
          ['Request errors', parsed.errors ?? '-'],
          ['Concurrent', parsed.concurrent ?? '-'],
          ['Healthcheck', state.health || '-'],
          ['Connector ID', readyJson?.connectorId ? readyJson.connectorId.slice(0, 13) : '-']
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-md bg-card p-3">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="mt-1 truncate text-lg font-semibold text-foreground">{String(value)}</div>
          </div>
        ))}
      </div>
      <Card title={`Raw metrics (${parsed.rows.length})`} actions={<input className={`${inputBase} w-64`} placeholder="Filter..." value={filter} onChange={(event) => setFilter(event.target.value)} />}>
        <LogView text={parsed.rows.join('\n') || '(no data)'} filter={filter} height="h-80" follow={false} />
      </Card>
    </div>
  )
}

export const LogsPage = () => {
  const [tab, setTab] = useState<'files' | 'tail' | 'metrics'>('files')
  return (
    <div>
      <Banner art="phases" title="Logs & Metrics" description="Service logs and the local metrics endpoint." tint="#5b86d6" />
      <PageHeader  />
      <Tabs
        tabs={[
          { id: 'files', label: 'File log' },
          { id: 'tail', label: 'Tail remote' },
          { id: 'metrics', label: 'Metrics & health' }
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'files' && <FileLogs />}
      {tab === 'tail' && <RemoteTail />}
      {tab === 'metrics' && <MetricsView />}
      <span className="hidden">
        <Badge>{formatTime(Date.now())}</Badge>
      </span>
    </div>
  )
}
