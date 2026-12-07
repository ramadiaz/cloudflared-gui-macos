import { useCallback, useEffect, useState } from 'react'
import { Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { useApp, useExec } from '../lib/app'
import { formatTime } from '../lib/format'
import { Badge, Button, Card, CommandPreview, ConfirmButton, EmptyState, Field, inputClass, Modal, NeedLogin, Notice, PageHeader, ResultView, Tabs, TunnelSelect, inputBase } from '../components/ui'

interface IpRoute {
  id?: string
  network: string
  tunnel_id: string
  tunnel_name?: string
  comment: string
  virtual_network_id?: string
  created_at?: string
}

interface Vnet {
  id: string
  name: string
  comment: string
  is_default_network: boolean
  created_at: string
}

const parseList = <T,>(stdout: string) => {
  try {
    return (JSON.parse(stdout.trim() || 'null') as T[] | null) ?? []
  } catch {
    return []
  }
}

const IpRoutes = () => {
  const { exec, tunnels, notify } = useApp()
  const [routes, setRoutes] = useState<IpRoute[]>([])
  const [vnets, setVnets] = useState<Vnet[]>([])
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [tunnelFilter, setTunnelFilter] = useState('')
  const [vnetFilter, setVnetFilter] = useState('')
  const [subset, setSubset] = useState('')
  const [superset, setSuperset] = useState('')
  const [comment, setComment] = useState('')
  const check = useExec()
  const [ip, setIp] = useState('')
  const [checkVnet, setCheckVnet] = useState('')

  const load = useCallback(async () => {
    const args = [
      'tunnel', 'route', 'ip', 'show', '-o', 'json',
      ...(deleted ? ['--filter-is-deleted'] : []),
      ...(tunnelFilter ? ['--filter-tunnel-id', tunnelFilter] : []),
      ...(vnetFilter ? ['--filter-vnet-id', vnetFilter] : []),
      ...(subset ? ['--nsub', subset] : []),
      ...(superset ? ['--nsup', superset] : []),
      ...(comment ? ['--filter-comment-is', comment] : [])
    ]
    const result = await exec(args)
    if (result.code === 0) {
      setRoutes(parseList<IpRoute>(result.stdout))
      setError('')
    } else setError(result.stderr || result.stdout)
    const vn = await exec(['tunnel', 'vnet', 'list', '-o', 'json'])
    if (vn.code === 0) setVnets(parseList<Vnet>(vn.stdout))
  }, [exec, deleted, tunnelFilter, vnetFilter, subset, superset, comment])

  useEffect(() => {
    load()
  }, [load])

  const AddForm = () => {
    const { busy, result, execute } = useExec()
    const [cidr, setCidr] = useState('')
    const [tunnel, setTunnel] = useState('')
    const [note, setNote] = useState('')
    const [vnet, setVnet] = useState('')
    const args = ['tunnel', 'route', 'ip', 'add', ...(vnet ? ['--vnet', vnet] : []), cidr || 'CIDR', tunnel || 'TUNNEL', ...(note ? [note] : [])]
    return (
      <div className="space-y-3">
        <Field label="CIDR">
          <input className={inputClass} value={cidr} onChange={(event) => setCidr(event.target.value)} placeholder="10.0.0.0/24" />
        </Field>
        <Field label="Tunnel">
          <TunnelSelect value={tunnel} onChange={setTunnel} />
        </Field>
        <Field label="Virtual network">
          <select className={inputClass} value={vnet} onChange={(event) => setVnet(event.target.value)}>
            <option value="">(default)</option>
            {vnets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Komentar">
          <input className={inputClass} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <CommandPreview args={args} />
        <ResultView result={result} />
        <div className="flex justify-end gap-2">
          <Button onClick={() => setAdding(false)}>Tutup</Button>
          <Button
            variant="primary"
            busy={busy}
            disabled={!cidr || !tunnel}
            onClick={async () => {
              const outcome = await execute(args)
              if (outcome.code === 0) {
                notify('Route ditambahkan', 'ok')
                load()
              }
            }}
          >
            Tambah
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Card
        title="Filter"
        actions={
          <>
            <Button small onClick={load}>
              <RefreshCw size={12} /> Muat
            </Button>
            <Button small variant="primary" onClick={() => setAdding(true)}>
              <Plus size={12} /> Route
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-3 gap-3">
          <Field label="Tunnel">
            <select className={inputClass} value={tunnelFilter} onChange={(event) => setTunnelFilter(event.target.value)}>
              <option value="">(semua)</option>
              {tunnels.map((tunnel) => (
                <option key={tunnel.id} value={tunnel.id}>
                  {tunnel.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Virtual network">
            <select className={inputClass} value={vnetFilter} onChange={(event) => setVnetFilter(event.target.value)}>
              <option value="">(semua)</option>
              {vnets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Komentar sama dengan">
            <input className={inputClass} value={comment} onChange={(event) => setComment(event.target.value)} />
          </Field>
          <Field label="Network subset dari">
            <input className={inputClass} value={subset} onChange={(event) => setSubset(event.target.value)} placeholder="10.0.0.0/8" />
          </Field>
          <Field label="Network superset dari">
            <input className={inputClass} value={superset} onChange={(event) => setSuperset(event.target.value)} placeholder="10.0.1.0/24" />
          </Field>
          <label className="flex items-center gap-2 pt-5 text-secondary-foreground">
            <input type="checkbox" className="accent-midground" checked={deleted} onChange={(event) => setDeleted(event.target.checked)} />
            Hanya yang sudah dihapus
          </label>
        </div>
      </Card>
      {error && <Notice tone="error">{error}</Notice>}
      <Card title={`Routing table (${routes.length})`}>
        {routes.length === 0 ? (
          <EmptyState>Belum ada IP route</EmptyState>
        ) : (
          <div>
            {routes.map((route, index) => (
              <div key={route.id ?? index} className="flex items-center justify-between border-t border-border/60 py-2.5 first:border-t-0">
                <div>
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-foreground">{route.network}</code>
                    <span className="text-muted-foreground">→</span>
                    <span className="text-secondary-foreground">{route.tunnel_name ?? tunnels.find((tunnel) => tunnel.id === route.tunnel_id)?.name ?? route.tunnel_id}</span>
                    {route.virtual_network_id && <Badge>{vnets.find((item) => item.id === route.virtual_network_id)?.name ?? 'vnet'}</Badge>}
                  </div>
                  <div className="text-[11px] text-dim">
                    {route.comment || '(tanpa komentar)'}
                    {route.created_at && ` · ${formatTime(route.created_at)}`}
                  </div>
                </div>
                {!deleted && (
                  <ConfirmButton
                    small
                    label={<Trash2 size={12} />}
                    title="Hapus route"
                    message={
                      <>
                        Hapus route <b>{route.network}</b>? Network ini tidak lagi bisa dijangkau lewat WARP.
                      </>
                    }
                    onConfirm={async () => {
                      const result = await exec(['tunnel', 'route', 'ip', 'delete', ...(route.virtual_network_id ? ['--vnet', route.virtual_network_id] : []), route.id ?? route.network])
                      notify(result.code === 0 ? 'Route dihapus' : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
                      load()
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card title="Cek route untuk sebuah IP">
        <div className="flex gap-2">
          <input className={inputClass} value={ip} onChange={(event) => setIp(event.target.value)} placeholder="10.0.0.5" />
          <select className={`${inputBase} w-56`} value={checkVnet} onChange={(event) => setCheckVnet(event.target.value)}>
            <option value="">(vnet default)</option>
            {vnets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <Button busy={check.busy} disabled={!ip} onClick={() => check.execute(['tunnel', 'route', 'ip', 'get', ...(checkVnet ? ['--vnet', checkVnet] : []), ip])}>
            <Search size={13} /> Cek
          </Button>
        </div>
        <div className="mt-3">
          <ResultView result={check.result} />
        </div>
      </Card>
      {adding && (
        <Modal title="Tambah IP route" onClose={() => setAdding(false)}>
          <AddForm />
        </Modal>
      )}
    </div>
  )
}

const Vnets = () => {
  const { exec, notify } = useApp()
  const [vnets, setVnets] = useState<Vnet[]>([])
  const [showDeleted, setShowDeleted] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [comment, setComment] = useState('')
  const [makeDefault, setMakeDefault] = useState(false)
  const [editing, setEditing] = useState<Vnet | null>(null)
  const [editName, setEditName] = useState('')
  const [editComment, setEditComment] = useState('')
  const [editDefault, setEditDefault] = useState(false)

  const load = useCallback(async () => {
    const result = await exec(['tunnel', 'vnet', 'list', '-o', 'json', ...(showDeleted ? ['--show-deleted'] : [])])
    if (result.code === 0) {
      setVnets(parseList<Vnet>(result.stdout))
      setError('')
    } else setError(result.stderr || result.stdout)
  }, [exec, showDeleted])

  useEffect(() => {
    load()
  }, [load])

  const report = (result: { code: number; stdout: string; stderr: string }, ok: string) => {
    notify(result.code === 0 ? ok : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
    if (result.code === 0) load()
    return result.code === 0
  }

  return (
    <div className="space-y-4">
      <Card title="Buat virtual network">
        <div className="grid grid-cols-[1fr_1fr_auto_auto] items-end gap-3">
          <Field label="Nama">
            <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Komentar">
            <input className={inputClass} value={comment} onChange={(event) => setComment(event.target.value)} />
          </Field>
          <label className="flex items-center gap-2 pb-2 text-secondary-foreground">
            <input type="checkbox" className="accent-midground" checked={makeDefault} onChange={(event) => setMakeDefault(event.target.checked)} />
            Jadikan default
          </label>
          <Button
            variant="primary"
            disabled={!name}
            onClick={async () => {
              const result = await exec(['tunnel', 'vnet', 'add', ...(makeDefault ? ['--default'] : []), name, ...(comment ? [comment] : [])])
              if (report(result, 'Virtual network dibuat')) {
                setName('')
                setComment('')
                setMakeDefault(false)
              }
            }}
          >
            Buat
          </Button>
        </div>
      </Card>
      {error && <Notice tone="error">{error}</Notice>}
      <Card
        title="Virtual networks"
        actions={
          <label className="flex items-center gap-2 text-muted-foreground">
            <input type="checkbox" className="accent-midground" checked={showDeleted} onChange={(event) => setShowDeleted(event.target.checked)} />
            Tampilkan yang dihapus
          </label>
        }
      >
        {vnets.length === 0 ? (
          <EmptyState>Tidak ada virtual network</EmptyState>
        ) : (
          <div>
            {vnets.map((item) => (
              <div key={item.id} className="flex items-center justify-between border-t border-border/60 py-2.5 first:border-t-0">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{item.name}</span>
                    {item.is_default_network && <Badge tone="brand">default</Badge>}
                  </div>
                  <div className="selectable font-mono text-[11px] text-dim">{item.id}</div>
                  <div className="text-[11px] text-dim">{item.comment}</div>
                </div>
                {!showDeleted && (
                  <div className="flex gap-1.5">
                    <Button
                      small
                      onClick={() => {
                        setEditing(item)
                        setEditName(item.name)
                        setEditComment(item.comment)
                        setEditDefault(false)
                      }}
                    >
                      Edit
                    </Button>
                    <ConfirmButton
                      small
                      label={<Trash2 size={12} />}
                      title="Hapus virtual network"
                      message={
                        <>
                          Hapus <b>{item.name}</b>? Hanya bisa jika tidak dipakai.
                        </>
                      }
                      onConfirm={async () => {
                        report(await exec(['tunnel', 'vnet', 'delete', item.id]), 'Virtual network dihapus')
                      }}
                    >
                      <ForceDelete id={item.id} onDone={load} />
                    </ConfirmButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <Field label="Nama">
              <input className={inputClass} value={editName} onChange={(event) => setEditName(event.target.value)} />
            </Field>
            <Field label="Komentar">
              <input className={inputClass} value={editComment} onChange={(event) => setEditComment(event.target.value)} />
            </Field>
            {!editing.is_default_network && (
              <label className="flex items-center gap-2 text-secondary-foreground">
                <input type="checkbox" className="accent-midground" checked={editDefault} onChange={(event) => setEditDefault(event.target.checked)} />
                Jadikan default
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing(null)}>Batal</Button>
              <Button
                variant="primary"
                onClick={async () => {
                  const result = await exec([
                    'tunnel', 'vnet', 'update',
                    ...(editName !== editing.name ? ['--name', editName] : []),
                    ...(editComment !== editing.comment ? ['--comment', editComment] : []),
                    ...(editDefault ? ['--default'] : []),
                    editing.id
                  ])
                  if (report(result, 'Virtual network diperbarui')) setEditing(null)
                }}
              >
                Simpan
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

const ForceDelete = ({ id, onDone }: { id: string; onDone: () => void }) => {
  const { exec, notify } = useApp()
  return (
    <div className="rounded-md border border-destructive/40 p-3">
      <p className="mb-2 text-xs text-destructive">Jika masih dipakai, hapus paksa: IP route di dalamnya ikut terhapus dan perangkat WARP dipindah ke vnet default.</p>
      <Button
        small
        variant="danger"
        onClick={async () => {
          const result = await exec(['tunnel', 'vnet', 'delete', '-f', id])
          notify(result.code === 0 ? 'Dihapus paksa' : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
          onDone()
        }}
      >
        Hapus paksa (-f)
      </Button>
    </div>
  )
}

export const RoutesPage = () => {
  const [tab, setTab] = useState<'ip' | 'vnet'>('ip')
  return (
    <div>
      <PageHeader title="Routes & Virtual Network" subtitle="cloudflared tunnel route ip / tunnel vnet. Route DNS dan LB ada di menu Route pada tiap tunnel." />
      <NeedLogin />
      <Tabs
        tabs={[
          { id: 'ip', label: 'IP routes' },
          { id: 'vnet', label: 'Virtual networks' }
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'ip' ? <IpRoutes /> : <Vnets />}
    </div>
  )
}
