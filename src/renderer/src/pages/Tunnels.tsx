import { useCallback, useEffect, useMemo, useState } from 'react'
import { Cloud, Eye, EyeOff, Play, Plus, RefreshCw, Square, Trash2 } from 'lucide-react'
import type { Tunnel, TunnelInfo } from '../../../shared/types'
import { api } from '../lib/api'
import { useApp, useExec } from '../lib/app'
import { formatTime, mask } from '../lib/format'
import { Badge, Button, Card, CommandPreview, CopyButton, DataTable, EmptyState, Field, inputClass, Modal, NeedLogin, Notice, PageHeader, PathInput, ResultView, inputBase } from '../components/ui'

type ModalState = { kind: 'create' } | { kind: 'info' | 'token' | 'delete' | 'cleanup' | 'route'; tunnel: Tunnel } | null

const CreateForm = ({ onDone }: { onDone: () => void }) => {
  const { reloadTunnels, notify } = useApp()
  const { busy, result, execute } = useExec()
  const [name, setName] = useState('')
  const [secret, setSecret] = useState('')
  const [credFile, setCredFile] = useState('')
  const args = useMemo(
    () => ['tunnel', 'create', ...(secret ? ['--secret', secret] : []), ...(credFile ? ['--credentials-file', credFile] : []), name || 'NAMA'],
    [name, secret, credFile]
  )
  return (
    <div className="space-y-3">
      <Field label="Nama tunnel">
        <input className={inputClass} autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="my-tunnel" />
      </Field>
      <Field label="Secret base64 (opsional, min 32 byte)">
        <input className={inputClass} type="password" value={secret} onChange={(event) => setSecret(event.target.value)} />
      </Field>
      <Field label="Credentials file (opsional)" hint="Default ~/.cloudflared/<UUID>.json">
        <PathInput value={credFile} onChange={setCredFile} />
      </Field>
      <CommandPreview args={args.map((arg) => (arg === secret && secret ? '***' : arg))} />
      <ResultView result={result} />
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>Tutup</Button>
        <Button
          variant="primary"
          busy={busy}
          disabled={!name.trim()}
          onClick={async () => {
            const outcome = await execute(args)
            if (outcome.code === 0) {
              notify(`Tunnel ${name} dibuat`, 'ok')
              reloadTunnels()
            }
          }}
        >
          Buat tunnel
        </Button>
      </div>
    </div>
  )
}

const InfoView = ({ tunnel }: { tunnel: Tunnel }) => {
  const { exec } = useApp()
  const [recent, setRecent] = useState(false)
  const [data, setData] = useState<TunnelInfo | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const result = await exec(['tunnel', 'info', '-o', 'json', ...(recent ? ['--rd'] : []), tunnel.id])
    if (result.code === 0) {
      setData(JSON.parse(result.stdout))
      setError('')
    } else setError(result.stderr || result.stdout)
  }, [exec, recent, tunnel.id])
  useEffect(() => {
    load()
  }, [load])
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-secondary-foreground">
          <input type="checkbox" className="accent-midground" checked={recent} onChange={(event) => setRecent(event.target.checked)} />
          Tampilkan koneksi yang baru terputus
        </label>
        <Button small onClick={load}>
          <RefreshCw size={12} /> Muat ulang
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {data && (!data.conns || data.conns.length === 0) && <EmptyState>Tidak ada connector aktif</EmptyState>}
      {data?.conns?.map((connector) => (
        <div key={connector.id} className="border-t border-border/60 py-3 first:border-t-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <code className="font-mono text-xs text-secondary-foreground">{connector.id}</code>
            <Badge tone="brand">{connector.version}</Badge>
            <Badge>{connector.arch}</Badge>
            <span className="text-xs text-muted-foreground">sejak {formatTime(connector.run_at)}</span>
          </div>
          <DataTable rows={(connector.conns ?? []) as unknown as Record<string, unknown>[]} />
        </div>
      ))}
    </div>
  )
}

const TokenView = ({ tunnel }: { tunnel: Tunnel }) => {
  const { exec } = useApp()
  const [token, setToken] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    exec(['tunnel', 'token', tunnel.id]).then((result) => (result.code === 0 ? setToken(result.stdout.trim()) : setError(result.stderr || result.stdout)))
  }, [exec, tunnel.id])
  if (error) return <Notice tone="error">{error}</Notice>
  return (
    <div className="space-y-3">
      <div className="selectable break-all rounded-md border border-border bg-surface p-3 font-mono text-xs text-secondary-foreground">{token ? (show ? token : mask(token)) : 'Memuat...'}</div>
      <div className="flex gap-2">
        <Button small onClick={() => setShow(!show)}>
          {show ? <EyeOff size={12} /> : <Eye size={12} />} {show ? 'Sembunyikan' : 'Tampilkan'}
        </Button>
        <CopyButton text={token} small={false} />
      </div>
      <Notice>Token memberi akses penuh untuk menjalankan tunnel ini. Jangan dibagikan.</Notice>
    </div>
  )
}

const DeleteView = ({ tunnel, onDone }: { tunnel: Tunnel; onDone: () => void }) => {
  const { reloadTunnels, notify } = useApp()
  const { busy, result, execute } = useExec()
  const [force, setForce] = useState(false)
  const [typed, setTyped] = useState('')
  const args = ['tunnel', 'delete', ...(force ? ['-f'] : []), tunnel.id]
  return (
    <div className="space-y-3">
      <Notice tone="error">
        Menghapus tunnel <b>{tunnel.name}</b> tidak bisa dibatalkan. Credentials file lokal tidak ikut terhapus.
      </Notice>
      <label className="flex items-center gap-2 text-secondary-foreground">
        <input type="checkbox" className="accent-midground" checked={force} onChange={(event) => setForce(event.target.checked)} />
        Paksa hapus (-f) walau masih terhubung atau punya route IP
      </label>
      <Field label={`Ketik "${tunnel.name}" untuk konfirmasi`}>
        <input className={inputClass} value={typed} onChange={(event) => setTyped(event.target.value)} />
      </Field>
      <CommandPreview args={args} />
      <ResultView result={result} />
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>Tutup</Button>
        <Button
          variant="danger"
          busy={busy}
          disabled={typed !== tunnel.name}
          onClick={async () => {
            const outcome = await execute(args)
            if (outcome.code === 0) {
              notify(`Tunnel ${tunnel.name} dihapus`, 'ok')
              await reloadTunnels()
              onDone()
            }
          }}
        >
          Hapus tunnel
        </Button>
      </div>
    </div>
  )
}

const CleanupView = ({ tunnel }: { tunnel: Tunnel }) => {
  const { reloadTunnels } = useApp()
  const { busy, result, execute } = useExec()
  const [connector, setConnector] = useState('')
  const args = ['tunnel', 'cleanup', ...(connector ? ['-c', connector] : []), tunnel.id]
  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">Menghapus catatan koneksi lama yang tersisa. Berguna bila tunnel gagal jalan karena koneksi lama.</p>
      <Field label="Connector ID (opsional, kosong = semua)">
        <input className={inputClass} value={connector} onChange={(event) => setConnector(event.target.value)} />
      </Field>
      <CommandPreview args={args} />
      <ResultView result={result} />
      <div className="flex justify-end">
        <Button
          variant="primary"
          busy={busy}
          onClick={async () => {
            await execute(args)
            reloadTunnels()
          }}
        >
          Cleanup
        </Button>
      </div>
    </div>
  )
}

const RouteView = ({ tunnel }: { tunnel: Tunnel }) => {
  const { busy, result, execute } = useExec()
  const [kind, setKind] = useState<'dns' | 'lb' | 'ip'>('dns')
  const [hostname, setHostname] = useState('')
  const [pool, setPool] = useState('')
  const [cidr, setCidr] = useState('')
  const [comment, setComment] = useState('')
  const [vnet, setVnet] = useState('')
  const [overwrite, setOverwrite] = useState(false)
  const args =
    kind === 'dns'
      ? ['tunnel', 'route', 'dns', ...(overwrite ? ['-f'] : []), tunnel.name, hostname || 'HOSTNAME']
      : kind === 'lb'
        ? ['tunnel', 'route', 'lb', tunnel.name, hostname || 'HOSTNAME', pool || 'POOL']
        : ['tunnel', 'route', 'ip', 'add', ...(vnet ? ['--vnet', vnet] : []), cidr || 'CIDR', tunnel.name, ...(comment ? [comment] : [])]
  const ready = kind === 'ip' ? Boolean(cidr) : kind === 'lb' ? Boolean(hostname && pool) : Boolean(hostname)
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(['dns', 'lb', 'ip'] as const).map((item) => (
          <Button key={item} small variant={kind === item ? 'primary' : 'default'} onClick={() => setKind(item)}>
            {item === 'dns' ? 'DNS (CNAME)' : item === 'lb' ? 'Load Balancer' : 'IP / CIDR (WARP)'}
          </Button>
        ))}
      </div>
      {kind !== 'ip' && (
        <Field label="Hostname">
          <input className={inputClass} value={hostname} onChange={(event) => setHostname(event.target.value)} placeholder="app.example.com" />
        </Field>
      )}
      {kind === 'dns' && (
        <label className="flex items-center gap-2 text-secondary-foreground">
          <input type="checkbox" className="accent-midground" checked={overwrite} onChange={(event) => setOverwrite(event.target.checked)} />
          Timpa DNS record yang sudah ada (-f)
        </label>
      )}
      {kind === 'lb' && (
        <Field label="Nama LB pool">
          <input className={inputClass} value={pool} onChange={(event) => setPool(event.target.value)} />
        </Field>
      )}
      {kind === 'ip' && (
        <>
          <Field label="CIDR">
            <input className={inputClass} value={cidr} onChange={(event) => setCidr(event.target.value)} placeholder="10.0.0.0/24" />
          </Field>
          <Field label="Komentar (opsional)">
            <input className={inputClass} value={comment} onChange={(event) => setComment(event.target.value)} />
          </Field>
          <Field label="Virtual network (ID/nama, opsional)">
            <input className={inputClass} value={vnet} onChange={(event) => setVnet(event.target.value)} />
          </Field>
        </>
      )}
      <CommandPreview args={args} />
      <ResultView result={result} />
      <div className="flex justify-end">
        <Button variant="primary" busy={busy} disabled={!ready} onClick={() => execute(args)}>
          Tambah route
        </Button>
      </div>
    </div>
  )
}

export const TunnelsPage = () => {
  const { tunnels, tunnelsError, tunnelsLoading, reloadTunnels, exec, startProc, stopProc, procs, service, reloadService, info, notify } = useApp()
  const [serviceTunnel, setServiceTunnel] = useState('')
  const [busyService, setBusyService] = useState(false)
  const [modal, setModal] = useState<ModalState>(null)
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<'name' | 'created' | 'connections'>('name')
  const [showDeleted, setShowDeleted] = useState(false)
  const [deleted, setDeleted] = useState<Tunnel[]>([])

  useEffect(() => {
    if (!info) return
    api
      .readFile(info.plistPath)
      .then((content) => setServiceTunnel(content.match(/<string>run<\/string>\s*<string>([^<]+)<\/string>/)?.[1] ?? ''))
      .catch(() => setServiceTunnel(''))
  }, [info, service?.state])

  useEffect(() => {
    if (!showDeleted) return
    exec(['tunnel', 'list', '-d', '-o', 'json']).then((result) => {
      if (result.code === 0) setDeleted(((JSON.parse(result.stdout.trim() || 'null') as Tunnel[] | null) ?? []).filter((tunnel) => !tunnel.deleted_at.startsWith('0001')))
    })
  }, [showDeleted, exec])

  const rows = useMemo(() => {
    const source = showDeleted ? [...tunnels, ...deleted] : tunnels
    return source
      .filter((tunnel) => tunnel.name.toLowerCase().includes(filter.toLowerCase()) || tunnel.id.includes(filter))
      .sort((a, b) =>
        sort === 'name' ? a.name.localeCompare(b.name) : sort === 'created' ? b.created_at.localeCompare(a.created_at) : (b.connections?.length ?? 0) - (a.connections?.length ?? 0)
      )
  }, [tunnels, deleted, showDeleted, filter, sort])

  const runningFor = (tunnel: Tunnel) =>
    procs.find((entry) => entry.info.running && entry.info.args[0] === 'tunnel' && entry.info.args.includes('run') && (entry.info.args.includes(tunnel.name) || entry.info.args.includes(tunnel.id)))

  const titles = { create: 'Buat tunnel', info: 'Info connector', token: 'Token tunnel', delete: 'Hapus tunnel', cleanup: 'Cleanup koneksi', route: 'Tambah route' }

  return (
    <div>
      <PageHeader
        title="Tunnels"
        subtitle="cloudflared tunnel list / create / info / token / delete / cleanup / route"
        actions={
          <>
            <Button busy={tunnelsLoading} onClick={reloadTunnels}>
              <RefreshCw size={13} /> Refresh
            </Button>
            <Button variant="primary" onClick={() => setModal({ kind: 'create' })}>
              <Plus size={13} /> Tunnel baru
            </Button>
          </>
        }
      />
      <NeedLogin />
      <div className="mb-3 flex items-center gap-3">
        <input className={`${inputBase} min-w-0 max-w-xs flex-1`} placeholder="Cari nama atau ID..." value={filter} onChange={(event) => setFilter(event.target.value)} />
        <select className={`${inputBase} w-40 shrink-0`} value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
          <option value="name">Urut: nama</option>
          <option value="created">Urut: terbaru</option>
          <option value="connections">Urut: koneksi</option>
        </select>
        <label className="flex shrink-0 items-center gap-2 whitespace-nowrap text-muted-foreground">
          <input type="checkbox" className="accent-midground" checked={showDeleted} onChange={(event) => setShowDeleted(event.target.checked)} />
          Tampilkan yang dihapus
        </label>
      </div>
      {tunnelsError && <Notice tone="error">{tunnelsError}</Notice>}
      {rows.length === 0 && !tunnelsError && <EmptyState>Tidak ada tunnel</EmptyState>}
      <div className="space-y-2">
        {rows.map((tunnel) => {
          const isDeleted = !tunnel.deleted_at.startsWith('0001')
          const proc = runningFor(tunnel)
          const ownedByService = service?.state === 'running' && (serviceTunnel === tunnel.name || serviceTunnel === tunnel.id)
          const connections = tunnel.connections ?? []
          return (
            <Card key={tunnel.id}>
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Cloud size={15} className={connections.length ? 'text-midground' : 'text-dim'} />
                    <span className="font-medium text-foreground">{tunnel.name}</span>
                    {isDeleted ? <Badge tone="error">dihapus</Badge> : <Badge tone={connections.length ? 'ok' : 'neutral'}>{connections.length ? `${connections.length} koneksi` : 'tidak aktif'}</Badge>}
                    {proc && <Badge tone="brand">dari GUI</Badge>}
                    {!proc && ownedByService && <Badge tone="brand">service launchd · PID {service?.pid}</Badge>}
                    {!proc && !ownedByService && connections.length > 0 && !isDeleted && <Badge tone="warn">eksternal</Badge>}
                  </div>
                  <div className="selectable mt-1 font-mono text-[11px] text-muted-foreground">{tunnel.id}</div>
                  <div className="mt-0.5 text-[11px] text-dim">
                    Dibuat {formatTime(tunnel.created_at)}
                    {connections.length > 0 && ` · edge ${[...new Set(connections.map((connection) => connection.colo_name))].join(', ')}`}
                  </div>
                </div>
                {!isDeleted && (
                  <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                    {proc ? (
                      <Button small variant="danger" onClick={() => stopProc(proc.info.id)}>
                        <Square size={12} /> Stop
                      </Button>
                    ) : ownedByService ? (
                      <>
                        <Button
                          small
                          variant="danger"
                          busy={busyService}
                          onClick={async () => {
                            setBusyService(true)
                            const result = await api.serviceControl('stop')
                            notify(result.code === 0 ? 'Service dihentikan' : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
                            await new Promise((done) => setTimeout(done, 1500))
                            await Promise.all([reloadService(), reloadTunnels()])
                            setBusyService(false)
                          }}
                        >
                          <Square size={12} /> Stop service
                        </Button>
                        <Button
                          small
                          busy={busyService}
                          onClick={async () => {
                            setBusyService(true)
                            const result = await api.serviceControl('restart')
                            notify(result.code === 0 ? 'Service direstart' : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
                            await new Promise((done) => setTimeout(done, 2000))
                            await Promise.all([reloadService(), reloadTunnels()])
                            setBusyService(false)
                          }}
                        >
                          <RefreshCw size={12} /> Restart
                        </Button>
                      </>
                    ) : connections.length > 0 ? (
                      <Button small disabled title="Tunnel ini terhubung dari proses di luar GUI (mesin lain atau terminal)">
                        <Play size={12} /> Run
                      </Button>
                    ) : (
                      <Button small onClick={() => startProc({ args: ['tunnel', 'run', tunnel.name], label: `run ${tunnel.name}` })}>
                        <Play size={12} /> Run
                      </Button>
                    )}
                    <Button small onClick={() => setModal({ kind: 'info', tunnel })}>
                      Info
                    </Button>
                    <Button small onClick={() => setModal({ kind: 'route', tunnel })}>
                      Route
                    </Button>
                    <Button small onClick={() => setModal({ kind: 'token', tunnel })}>
                      Token
                    </Button>
                    <Button small onClick={() => setModal({ kind: 'cleanup', tunnel })}>
                      Cleanup
                    </Button>
                    <Button small variant="danger" onClick={() => setModal({ kind: 'delete', tunnel })}>
                      <Trash2 size={12} />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )
        })}
      </div>
      {modal && (
        <Modal title={`${titles[modal.kind]}${'tunnel' in modal ? ` · ${modal.tunnel.name}` : ''}`} wide={modal.kind === 'info'} onClose={() => setModal(null)}>
          {modal.kind === 'create' && <CreateForm onDone={() => setModal(null)} />}
          {modal.kind === 'info' && <InfoView tunnel={modal.tunnel} />}
          {modal.kind === 'token' && <TokenView tunnel={modal.tunnel} />}
          {modal.kind === 'delete' && <DeleteView tunnel={modal.tunnel} onDone={() => setModal(null)} />}
          {modal.kind === 'cleanup' && <CleanupView tunnel={modal.tunnel} />}
          {modal.kind === 'route' && <RouteView tunnel={modal.tunnel} />}
        </Modal>
      )}
    </div>
  )
}
