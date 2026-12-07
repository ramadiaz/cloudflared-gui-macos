import { useState } from 'react'
import { IconDownload as Download, IconLogin as LogIn, IconRefresh as RefreshCw, IconStethoscope as Stethoscope } from '@tabler/icons-react'
import { api } from '../lib/api'
import { useApp, useExec } from '../lib/app'
import { Badge, Button, Card, CommandPreview, ConfirmButton, Field, inputClass, Notice, PageHeader, PathInput, ResultView, ListRow, Banner } from '../components/ui'

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <ListRow title={label} action={<span className="selectable min-w-0 truncate font-mono text-xs text-secondary-foreground">{value}</span>} />
)

export const SystemPage = () => {
  const { info, reloadInfo, startProc, notify, latestVersion } = useApp()
  const [binary, setBinary] = useState('')
  const [loginUrl, setLoginUrl] = useState('')
  const [fedramp, setFedramp] = useState(false)
  const [beta, setBeta] = useState(false)
  const [targetVersion, setTargetVersion] = useState('')
  const [metrics, setMetrics] = useState('127.0.0.1:20241')
  const [diagFlags, setDiagFlags] = useState<Record<string, boolean>>({})
  const [diagContainer, setDiagContainer] = useState('')
  const [diagPod, setDiagPod] = useState('')
  const version = useExec()
  const ready = useExec()
  const update = useExec()

  const loginArgs = ['tunnel', 'login', ...(fedramp ? ['--fedramp'] : []), ...(loginUrl ? ['--loginURL', loginUrl] : [])]
  const updateArgs = ['update', ...(beta ? ['--beta'] : []), ...(targetVersion ? ['--version', targetVersion] : [])]
  const diagArgs = [
    'tunnel',
    'diag',
    '--metrics',
    metrics,
    ...Object.entries(diagFlags).filter(([, on]) => on).map(([flag]) => `--${flag}`),
    ...(diagContainer ? ['--diag-container-id', diagContainer] : []),
    ...(diagPod ? ['--diag-pod-id', diagPod] : [])
  ]
  const diagOptions = ['no-diag-logs', 'no-diag-metrics', 'no-diag-system', 'no-diag-runtime', 'no-diag-network']

  return (
    <div>
      <Banner art="bottom" title="System" description="Binary, version, updates and environment." tint="#9fb0cf" />
      <PageHeader />
      <div>
        <Card title="Installation">
          <Row label="Version" value={info?.version || 'not found'} />
          <Row label="Binary" value={info?.binary} />
          <Row label="Directory" value={info?.cloudflaredDir} />
          <Row label="Default config" value={info?.configPath} />
          <Row label="Login (cert.pem)" value={<Badge tone={info?.certExists ? 'ok' : 'warn'}>{info?.certExists ? 'present' : 'missing'}</Badge>} />
          {latestVersion && <Row label="Latest version" value={latestVersion} />}
          <div className="mt-3 space-y-2">
            <Field label="Override cloudflared binary path" hint="Leave empty to auto-detect (/opt/homebrew/bin, /usr/local/bin)">
              <PathInput value={binary || info?.settings.binaryPath || ''} onChange={setBinary} />
            </Field>
            <div className="flex gap-2">
              <Button
                onClick={async () => {
                  await api.setSettings({ binaryPath: binary })
                  await reloadInfo()
                  notify('Binary path saved', 'ok')
                }}
              >
                Save path
              </Button>
              <Button busy={version.busy} onClick={() => version.execute(['version'])}>
                cloudflared version
              </Button>
            </div>
            <ResultView result={version.result} />
          </div>
        </Card>
        <Card title="Login Cloudflare">
          <div className="space-y-3">
            <p className="text-muted-foreground">A browser opens to pick a zone, then cert.pem is saved to ~/.cloudflared.</p>
            <Field label="Login URL (optional)">
              <input className={inputClass} value={loginUrl} onChange={(event) => setLoginUrl(event.target.value)} />
            </Field>
            <label className="flex cursor-pointer flex-row-reverse items-center justify-between gap-4 py-2 text-[0.8125rem] text-foreground">
              <input type="checkbox"  checked={fedramp} onChange={(event) => setFedramp(event.target.checked)} />
              FedRAMP High (--fedramp)
            </label>
            <CommandPreview args={loginArgs} />
            <div className="flex gap-2">
              <Button
                variant="primary"
                onClick={async () => {
                  await startProc({ args: loginArgs, label: 'tunnel login' })
                  setTimeout(reloadInfo, 15000)
                }}
              >
                <LogIn size={13} /> Login
              </Button>
              <ConfirmButton
                label="Remove cert.pem"
                title="Remove cert.pem"
                message="The certificate will be renamed to cert.pem.removed-<time> (not deleted permanently). Tunnel management commands will need a new login."
                confirmLabel="Move"
                disabled={!info?.certExists}
                onConfirm={async () => {
                  const moved = await api.removeCert()
                  notify(moved ? `Moved to ${moved}` : 'cert.pem not found', 'ok')
                  reloadInfo()
                }}
              />
            </div>
          </div>
        </Card>
        <Card title="Update">
          <div className="space-y-3">
            <Notice tone="info">
              Homebrew installs should be updated with <code>brew upgrade cloudflared</code>. The <code>cloudflared update</code> command may be refused for binaries managed by a package manager.
            </Notice>
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => startProc({ command: 'brew', args: ['upgrade', 'cloudflared'], label: 'brew upgrade cloudflared' })}>
                <Download size={13} /> brew upgrade
              </Button>
            </div>
            <Field label="Specific version (optional, e.g. 2026.11.0)">
              <input className={inputClass} value={targetVersion} onChange={(event) => setTargetVersion(event.target.value)} />
            </Field>
            <label className="flex cursor-pointer flex-row-reverse items-center justify-between gap-4 py-2 text-[0.8125rem] text-foreground">
              <input type="checkbox"  checked={beta} onChange={(event) => setBeta(event.target.checked)} />
              Beta version (--beta)
            </label>
            <CommandPreview args={updateArgs} />
            <ConfirmButton
              variant="default"
              label={
                <>
                  <RefreshCw size={13} /> cloudflared update
                </>
              }
              title="Run cloudflared update"
              message="The cloudflared binary is replaced if a newer version exists. Exit code 11 means the update succeeded. Running tunnels need a restart."
              confirmLabel="Update"
              onConfirm={async () => {
                const result = await update.execute(updateArgs, { timeoutMs: 180_000 })
                if (result.code === 11) {
                  notify('Update succeeded', 'ok')
                  reloadInfo()
                }
              }}
            />
            <ResultView result={update.result} />
          </div>
        </Card>
        <Card title="Diagnostics">
          <div className="space-y-3">
            <Field label="Metrics address of the running instance">
              <input className={inputClass} value={metrics} onChange={(event) => setMetrics(event.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              {diagOptions.map((flag) => (
                <label key={flag} className="flex items-center gap-2 text-secondary-foreground">
                  <input type="checkbox"  checked={diagFlags[flag] ?? false} onChange={(event) => setDiagFlags({ ...diagFlags, [flag]: event.target.checked })} />
                  --{flag}
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Container ID">
                <input className={inputClass} value={diagContainer} onChange={(event) => setDiagContainer(event.target.value)} />
              </Field>
              <Field label="Kubernetes pod">
                <input className={inputClass} value={diagPod} onChange={(event) => setDiagPod(event.target.value)} />
              </Field>
            </div>
            <CommandPreview args={diagArgs} />
            <div className="flex gap-2">
              <Button onClick={() => startProc({ args: diagArgs, label: 'tunnel diag', cwd: info?.home })}>
                <Stethoscope size={13} /> Create diagnostics report
              </Button>
              <Button busy={ready.busy} onClick={() => ready.execute(['tunnel', '--metrics', metrics, 'ready'])}>
                tunnel ready
              </Button>
            </div>
            <p className="text-[11px] text-dim">The zip report is written to ~ (home directory).</p>
            <ResultView result={ready.result} />
          </div>
        </Card>
      </div>
    </div>
  )
}
