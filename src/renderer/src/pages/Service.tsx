import { useEffect, useState } from 'react'
import { Play, RefreshCw, Save, Square } from 'lucide-react'
import { api } from '../lib/api'
import { useApp, useExec } from '../lib/app'
import { Badge, Button, Card, CommandPreview, ConfirmButton, Field, inputClass, LogView, Notice, PageHeader, ResultView, inputBase } from '../components/ui'

export const ServicePage = () => {
  const { service, reloadService, info, notify, tunnels, exec } = useApp()
  const installer = useExec()
  const [token, setToken] = useState('')
  const [plist, setPlist] = useState('')
  const [plistOriginal, setPlistOriginal] = useState('')
  const [logs, setLogs] = useState({ out: '', err: '' })
  const [busyAction, setBusyAction] = useState('')

  const loadPlist = async () => {
    if (!info) return
    if (await api.fileExists(info.plistPath).catch(() => false)) {
      const content = await api.readFile(info.plistPath)
      setPlist(content)
      setPlistOriginal(content)
    } else {
      setPlist('')
      setPlistOriginal('')
    }
  }

  const loadLogs = async () => {
    if (!info) return
    const read = async (name: string) => {
      try {
        return (await api.readLog(`${info.home}/Library/Logs/${name}`, 100_000)).text
      } catch {
        return ''
      }
    }
    setLogs({ out: await read('com.cloudflare.cloudflared.out.log'), err: await read('com.cloudflare.cloudflared.err.log') })
  }

  useEffect(() => {
    loadPlist()
    loadLogs()
  }, [info, service?.state])

  const control = async (action: 'start' | 'stop' | 'restart') => {
    setBusyAction(action)
    const result = await api.serviceControl(action)
    notify(result.code === 0 ? `Service ${action} berhasil` : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
    await new Promise((done) => setTimeout(done, 800))
    await reloadService()
    await loadLogs()
    setBusyAction('')
  }

  const tunnelArg = plist.match(/<string>run<\/string>\s*<string>([^<]+)<\/string>/)?.[1]
  const dirty = plist !== plistOriginal

  return (
    <div>
      <PageHeader
        title="Service (launchd)"
        subtitle={info?.plistPath}
        actions={
          <Button onClick={() => { reloadService(); loadLogs() }}>
            <RefreshCw size={13} /> Refresh
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4">
        <Card title="Status">
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Terpasang</span>
              <Badge tone={service?.installed ? 'ok' : 'neutral'}>{service?.installed ? 'ya' : 'belum'}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Dimuat di launchd</span>
              <Badge tone={service?.loaded ? 'ok' : 'neutral'}>{service?.loaded ? 'ya' : 'tidak'}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">State</span>
              <span className="text-foreground">{service?.state ?? '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">PID</span>
              <span className="text-foreground">{service?.pid ?? '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Runs / last exit</span>
              <span className="text-foreground">
                {service?.runs ?? '-'} / {service?.lastExit ?? '-'}
              </span>
            </div>
            <div className="flex gap-2 pt-2">
              <Button small variant="primary" busy={busyAction === 'start'} disabled={!service?.installed} onClick={() => control('start')}>
                <Play size={12} /> Start
              </Button>
              <Button small busy={busyAction === 'restart'} disabled={!service?.installed} onClick={() => control('restart')}>
                <RefreshCw size={12} /> Restart
              </Button>
              <Button small variant="danger" busy={busyAction === 'stop'} disabled={!service?.loaded} onClick={() => control('stop')}>
                <Square size={12} /> Stop
              </Button>
            </div>
            <p className="text-[11px] text-dim">Stop memakai launchctl bootout, jadi tidak otomatis jalan lagi sampai Start atau login berikutnya (RunAtLoad).</p>
          </div>
        </Card>
        <Card title="Pasang / hapus">
          <div className="space-y-3">
            <Field label="Token tunnel (opsional)" hint="Kosongkan untuk memakai config.yml. Dengan token, file token ditulis ke direktori service.">
              <input className={inputClass} type="password" value={token} onChange={(event) => setToken(event.target.value)} />
            </Field>
            <Field label="Isi token dari tunnel">
              <select
                className={inputClass}
                value=""
                onChange={async (event) => {
                  if (!event.target.value) return
                  const result = await exec(['tunnel', 'token', event.target.value])
                  if (result.code === 0) setToken(result.stdout.trim())
                  else notify(result.stderr, 'error')
                }}
              >
                <option value="">Pilih tunnel...</option>
                {tunnels.map((tunnel) => (
                  <option key={tunnel.id} value={tunnel.id}>
                    {tunnel.name}
                  </option>
                ))}
              </select>
            </Field>
            <CommandPreview args={['service', 'install', ...(token ? ['***'] : [])]} />
            <div className="flex gap-2">
              <Button
                variant="primary"
                busy={installer.busy}
                onClick={async () => {
                  const result = await installer.execute(['service', 'install', ...(token ? [token] : [])])
                  notify(result.code === 0 ? 'Service terpasang' : 'Gagal memasang service', result.code === 0 ? 'ok' : 'error')
                  reloadService()
                  loadPlist()
                }}
              >
                Install
              </Button>
              <ConfirmButton
                label="Uninstall"
                title="Uninstall service"
                message="Service launch agent akan dihentikan dan dihapus. Tunnel yang berjalan lewat service akan mati."
                confirmLabel="Uninstall"
                onConfirm={async () => {
                  const result = await installer.execute(['service', 'uninstall'])
                  notify(result.code === 0 ? 'Service dihapus' : 'Gagal uninstall', result.code === 0 ? 'ok' : 'error')
                  reloadService()
                  loadPlist()
                }}
              />
            </div>
            <ResultView result={installer.result} />
          </div>
        </Card>
        <Card
          title="Launch agent plist"
          className="col-span-2"
          actions={
            <Button
              small
              variant="primary"
              disabled={!dirty}
              onClick={async () => {
                const result = await api.writePlist(plist)
                if (result.code !== 0) return notify(result.stderr || result.stdout, 'error')
                setPlistOriginal(plist)
                notify('plist disimpan. Restart service agar berlaku.', 'ok')
              }}
            >
              <Save size={12} /> Simpan
            </Button>
          }
        >
          {!service?.installed ? (
            <Notice tone="info">Service belum terpasang.</Notice>
          ) : (
            <div className="space-y-3">
              {tunnelArg && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Tunnel yang dijalankan:</span>
                  <select
                    className={`${inputBase} w-64`}
                    value={tunnelArg}
                    onChange={(event) => setPlist(plist.replace(`<string>run</string>\n\t\t<string>${tunnelArg}</string>`, `<string>run</string>\n\t\t<string>${event.target.value}</string>`))}
                  >
                    {[...new Set([tunnelArg, ...tunnels.map((tunnel) => tunnel.name)])].map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </div>
              )}
              <textarea
                spellCheck={false}
                className="selectable h-72 w-full resize-none rounded-md border border-border bg-surface p-3 font-mono text-xs text-foreground outline-none focus:border-ring"
                value={plist}
                onChange={(event) => setPlist(event.target.value)}
              />
              <p className="text-[11px] text-dim">Disimpan setelah lolos plutil -lint. Backup: .plist.bak. Restart service untuk menerapkan.</p>
            </div>
          )}
        </Card>
        <Card title="stdout log" className="col-span-1">
          <LogView text={logs.out || '(kosong)'} height="h-64" />
        </Card>
        <Card title="stderr log" className="col-span-1">
          <LogView text={logs.err || '(kosong)'} height="h-64" />
        </Card>
      </div>
    </div>
  )
}
