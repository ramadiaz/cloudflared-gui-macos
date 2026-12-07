import { useState } from 'react'
import { Download, LogIn, RefreshCw, Stethoscope } from 'lucide-react'
import { api } from '../lib/api'
import { useApp, useExec } from '../lib/app'
import { Badge, Button, Card, CommandPreview, ConfirmButton, Field, inputClass, Notice, PageHeader, PathInput, ResultView } from '../components/ui'

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2 last:border-0">
    <span className="text-muted-foreground">{label}</span>
    <span className="selectable truncate font-mono text-xs text-foreground">{value}</span>
  </div>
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
    <div className="space-y-4">
      <PageHeader title="Sistem" subtitle="Binary, login Cloudflare, update, dan diagnostik" />
      <div className="grid grid-cols-2 gap-4">
        <Card title="Instalasi">
          <Row label="Versi" value={info?.version || 'tidak ditemukan'} />
          <Row label="Binary" value={info?.binary} />
          <Row label="Direktori" value={info?.cloudflaredDir} />
          <Row label="Config default" value={info?.configPath} />
          <Row label="Login (cert.pem)" value={<Badge tone={info?.certExists ? 'ok' : 'warn'}>{info?.certExists ? 'ada' : 'belum'}</Badge>} />
          {latestVersion && <Row label="Versi terbaru" value={latestVersion} />}
          <div className="mt-3 space-y-2">
            <Field label="Override path binary cloudflared" hint="Kosongkan untuk auto-detect (/opt/homebrew/bin, /usr/local/bin)">
              <PathInput value={binary || info?.settings.binaryPath || ''} onChange={setBinary} />
            </Field>
            <div className="flex gap-2">
              <Button
                onClick={async () => {
                  await api.setSettings({ binaryPath: binary })
                  await reloadInfo()
                  notify('Path binary disimpan', 'ok')
                }}
              >
                Simpan path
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
            <p className="text-muted-foreground">Browser terbuka untuk memilih zona, lalu cert.pem disimpan ke ~/.cloudflared.</p>
            <Field label="Login URL (opsional)">
              <input className={inputClass} value={loginUrl} onChange={(event) => setLoginUrl(event.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-secondary-foreground">
              <input type="checkbox" className="accent-midground" checked={fedramp} onChange={(event) => setFedramp(event.target.checked)} />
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
                label="Hapus cert.pem"
                title="Hapus cert.pem"
                message="Sertifikat akan diganti nama menjadi cert.pem.removed-<waktu> (bukan dihapus permanen). Perintah manajemen tunnel butuh login ulang."
                confirmLabel="Pindahkan"
                disabled={!info?.certExists}
                onConfirm={async () => {
                  const moved = await api.removeCert()
                  notify(moved ? `Dipindah ke ${moved}` : 'cert.pem tidak ada', 'ok')
                  reloadInfo()
                }}
              />
            </div>
          </div>
        </Card>
        <Card title="Update">
          <div className="space-y-3">
            <Notice tone="info">
              Instalasi lewat Homebrew sebaiknya di-update dengan <code>brew upgrade cloudflared</code>. Perintah <code>cloudflared update</code> bisa ditolak untuk binary yang dikelola package manager.
            </Notice>
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => startProc({ command: 'brew', args: ['upgrade', 'cloudflared'], label: 'brew upgrade cloudflared' })}>
                <Download size={13} /> brew upgrade
              </Button>
            </div>
            <Field label="Versi spesifik (opsional, mis. 2026.11.0)">
              <input className={inputClass} value={targetVersion} onChange={(event) => setTargetVersion(event.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-secondary-foreground">
              <input type="checkbox" className="accent-midground" checked={beta} onChange={(event) => setBeta(event.target.checked)} />
              Versi beta (--beta)
            </label>
            <CommandPreview args={updateArgs} />
            <ConfirmButton
              variant="default"
              label={
                <>
                  <RefreshCw size={13} /> cloudflared update
                </>
              }
              title="Jalankan cloudflared update"
              message="Binary cloudflared akan diganti bila ada versi baru. Exit code 11 berarti update berhasil. Tunnel yang berjalan perlu direstart."
              confirmLabel="Update"
              onConfirm={async () => {
                const result = await update.execute(updateArgs, { timeoutMs: 180_000 })
                if (result.code === 11) {
                  notify('Update berhasil', 'ok')
                  reloadInfo()
                }
              }}
            />
            <ResultView result={update.result} />
          </div>
        </Card>
        <Card title="Diagnostik">
          <div className="space-y-3">
            <Field label="Metrics address instance yang berjalan">
              <input className={inputClass} value={metrics} onChange={(event) => setMetrics(event.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              {diagOptions.map((flag) => (
                <label key={flag} className="flex items-center gap-2 text-secondary-foreground">
                  <input type="checkbox" className="accent-midground" checked={diagFlags[flag] ?? false} onChange={(event) => setDiagFlags({ ...diagFlags, [flag]: event.target.checked })} />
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
                <Stethoscope size={13} /> Buat laporan diag
              </Button>
              <Button busy={ready.busy} onClick={() => ready.execute(['tunnel', '--metrics', metrics, 'ready'])}>
                tunnel ready
              </Button>
            </div>
            <p className="text-[11px] text-dim">Laporan zip ditulis ke ~ (direktori home).</p>
            <ResultView result={ready.result} />
          </div>
        </Card>
      </div>
    </div>
  )
}
