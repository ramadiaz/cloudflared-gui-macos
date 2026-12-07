import { useEffect, useState } from 'react'
import { IconPlayerPlay as Play, IconRefresh as RefreshCw, IconDeviceFloppy as Save, IconSquare as Square } from '@tabler/icons-react'
import { api } from '../lib/api'
import { useApp, useExec } from '../lib/app'
import { Badge, Button, Card, CommandPreview, ConfirmButton, Field, inputClass, LogView, Notice, PageHeader, ResultView, inputBase, ListRow, Banner } from '../components/ui'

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
    notify(result.code === 0 ? `Service ${action} succeeded` : result.stderr || result.stdout, result.code === 0 ? 'ok' : 'error')
    await new Promise((done) => setTimeout(done, 800))
    await reloadService()
    await loadLogs()
    setBusyAction('')
  }

  const tunnelArg = plist.match(/<string>run<\/string>\s*<string>([^<]+)<\/string>/)?.[1]
  const dirty = plist !== plistOriginal

  return (
    <div>
      <Banner art="top" title="Service" description="Install and control the launchd service." tint="#55a583" />
      <PageHeader
        subtitle={info?.plistPath}
        actions={
          <Button onClick={() => { reloadService(); loadLogs() }}>
            <RefreshCw size={13} /> Refresh
          </Button>
        }
      />
      <div>
        <Card title="Status">
          <ListRow title="Installed" action={<Badge tone={service?.installed ? 'ok' : 'neutral'}>{service?.installed ? 'yes' : 'no'}</Badge>} />
          <ListRow title="Loaded in launchd" action={<Badge tone={service?.loaded ? 'ok' : 'neutral'}>{service?.loaded ? 'yes' : 'no'}</Badge>} />
          <ListRow title="State" action={<span className="text-[0.8125rem]">{service?.state ?? '-'}</span>} />
          <ListRow title="PID" action={<span className="text-[0.8125rem]">{service?.pid ?? '-'}</span>} />
          <ListRow title="Runs / last exit" action={<span className="text-[0.8125rem]">{service?.runs ?? '-'} / {service?.lastExit ?? '-'}</span>} />
          <ListRow
            title="Control"
            description="Stop uses launchctl bootout, so the service will not start again until Start or the next login (RunAtLoad)."
            action={
              <>
                <Button small variant="primary" busy={busyAction === 'start'} disabled={!service?.installed} onClick={() => control('start')}>
                  <Play size={12} /> Start
                </Button>
                <Button small busy={busyAction === 'restart'} disabled={!service?.installed} onClick={() => control('restart')}>
                  <RefreshCw size={12} /> Restart
                </Button>
                <Button small variant="danger" busy={busyAction === 'stop'} disabled={!service?.loaded} onClick={() => control('stop')}>
                  <Square size={12} /> Stop
                </Button>
              </>
            }
          />
        </Card>
        <Card title="Install / remove">
          <div className="space-y-3">
            <Field label="Tunnel token (optional)" hint="Leave empty to use config.yml. With a token, the token file is written to the service directory.">
              <input className={inputClass} type="password" value={token} onChange={(event) => setToken(event.target.value)} />
            </Field>
            <Field label="Fill token from tunnel">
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
                <option value="">Select a tunnel...</option>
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
                  notify(result.code === 0 ? 'Service installed' : 'Failed to install service', result.code === 0 ? 'ok' : 'error')
                  reloadService()
                  loadPlist()
                }}
              >
                Install
              </Button>
              <ConfirmButton
                label="Uninstall"
                title="Uninstall service"
                message="The launch agent will be stopped and removed. Tunnels running through the service will go down."
                confirmLabel="Uninstall"
                onConfirm={async () => {
                  const result = await installer.execute(['service', 'uninstall'])
                  notify(result.code === 0 ? 'Service removed' : 'Uninstall failed', result.code === 0 ? 'ok' : 'error')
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
          
          actions={
            <Button
              small
              variant="primary"
              disabled={!dirty}
              onClick={async () => {
                const result = await api.writePlist(plist)
                if (result.code !== 0) return notify(result.stderr || result.stdout, 'error')
                setPlistOriginal(plist)
                notify('plist saved. Restart the service to apply.', 'ok')
              }}
            >
              <Save size={12} /> Save
            </Button>
          }
        >
          {!service?.installed ? (
            <Notice tone="info">Service is not installed.</Notice>
          ) : (
            <div className="space-y-3">
              {tunnelArg && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Tunnel being run:</span>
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
                className="selectable h-72 w-full resize-none field rounded-lg p-3 font-mono text-xs text-foreground"
                value={plist}
                onChange={(event) => setPlist(event.target.value)}
              />
              <p className="text-[11px] text-dim">Saved after passing plutil -lint. Backup: .plist.bak. Restart the service to apply.</p>
            </div>
          )}
        </Card>
        <Card title="stdout log" >
          <LogView text={logs.out || '(empty)'} height="h-64" />
        </Card>
        <Card title="stderr log" >
          <LogView text={logs.err || '(empty)'} height="h-64" />
        </Card>
      </div>
    </div>
  )
}
