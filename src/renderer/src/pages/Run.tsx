import { useMemo, useState } from 'react'
import { Play } from 'lucide-react'
import { useApp } from '../lib/app'
import { buildFlags, emptyValues, missingRequired, originFlags, runFlags, text, list, tunnelFlags, type FieldValues } from '../lib/fields'
import { Button, Card, CommandPreview, Field, FlagForm, NeedLogin, Notice, PageHeader, Tabs, TunnelSelect, inputClass } from '../components/ui'

type Mode = 'named' | 'token' | 'quick'

const quickSpecs = [
  text('name', 'Nama stabil (-n)', 'Quick / hostname', { hint: 'Buat, route, dan jalankan sekaligus' }),
  text('hostname', 'Hostname', 'Quick / hostname'),
  text('lb-pool', 'LB pool', 'Quick / hostname'),
  list('allowed-mail', 'Email diizinkan (Quick Tunnel terproteksi)', 'Quick / hostname', { eq: true, hint: 'Satu per baris' }),
  ...originFlags
]

const specsByMode = {
  named: [...tunnelFlags, ...runFlags],
  token: [...tunnelFlags, ...runFlags],
  quick: [...tunnelFlags, ...quickSpecs]
}

const parentNames = new Set(tunnelFlags.map((spec) => spec.name))

export const RunPage = () => {
  const { startProc, info } = useApp()
  const [mode, setMode] = useState<Mode>('named')
  const [tunnel, setTunnel] = useState('')
  const [values, setValues] = useState<Record<Mode, FieldValues>>({
    named: emptyValues(specsByMode.named),
    token: emptyValues(specsByMode.token),
    quick: { ...emptyValues(specsByMode.quick), url: 'http://localhost:8080' }
  })
  const [label, setLabel] = useState('')

  const specs = specsByMode[mode]
  const current = values[mode]

  const args = useMemo(() => {
    const parentSpecs = specs.filter((spec) => parentNames.has(spec.name))
    const childSpecs = specs.filter((spec) => !parentNames.has(spec.name))
    const parent = buildFlags(parentSpecs, current)
    const child = buildFlags(childSpecs, current)
    if (mode === 'quick') return ['tunnel', ...parent, ...child]
    return ['tunnel', ...parent, 'run', ...child, ...(mode === 'named' ? [tunnel || 'TUNNEL'] : [])]
  }, [specs, current, mode, tunnel])

  const missing = missingRequired(specs, current)
  const needsTunnel = mode === 'named' && !tunnel
  const needsToken = mode === 'token' && !current['token'] && !current['token-file']

  return (
    <div>
      <PageHeader title="Jalankan tunnel" subtitle="cloudflared tunnel run / quick tunnel, berjalan sebagai proses yang dikelola GUI" />
      <NeedLogin />
      <Tabs
        tabs={[
          { id: 'named', label: 'Tunnel terdaftar' },
          { id: 'token', label: 'Dengan token' },
          { id: 'quick', label: 'Quick / one-off' }
        ]}
        value={mode}
        onChange={setMode}
      />
      <div className="grid grid-cols-[1fr_360px] gap-4">
        <div className="space-y-3">
          {mode === 'named' && (
            <Card title="Tunnel">
              <Field label="Pilih tunnel" hint="Kosongkan lalu isi 'tunnel:' di config.yml bila ingin pakai config default">
                <TunnelSelect value={tunnel} onChange={setTunnel} />
              </Field>
            </Card>
          )}
          {mode === 'token' && <Notice tone="info">Isi token di grup Kredensial. Mode ini tidak membutuhkan cert.pem atau credentials file.</Notice>}
          {mode === 'quick' && (
            <Notice tone="info">
              Tanpa subcommand: <code>cloudflared tunnel --url http://localhost:8080</code> membuat URL trycloudflare.com sementara. Tidak butuh login.
            </Notice>
          )}
          <FlagForm
            specs={specs}
            values={current}
            onChange={(next) => setValues({ ...values, [mode]: next })}
            openGroups={mode === 'quick' ? 2 : 0}
          />
        </div>
        <div className="sticky top-0 space-y-3 self-start">
          <Card title="Eksekusi">
            <div className="space-y-3">
              <Field label="Label proses">
                <input
                  className={inputClass}
                  value={label}
                  placeholder={mode === 'quick' ? 'quick tunnel' : tunnel ? `run ${tunnel}` : 'run'}
                  onChange={(event) => setLabel(event.target.value)}
                />
              </Field>
              <CommandPreview args={args.map((arg, index) => (args[index - 1] === '--token' ? '***' : arg))} />
              {(needsTunnel || needsToken) && <Notice tone="info">{needsTunnel ? 'Pilih tunnel dulu sebelum menjalankan.' : 'Isi token atau token file di grup Kredensial.'}</Notice>}
              {missing.length > 0 && <Notice>Wajib diisi: {missing.map((spec) => spec.label).join(', ')}</Notice>}
              <Button
                variant="primary"
                className="w-full"
                disabled={!info?.version || needsTunnel || needsToken || missing.length > 0}
                onClick={() => startProc({ args, label: label || (mode === 'quick' ? 'quick tunnel' : `run ${tunnel || 'token'}`) })}
              >
                <Play size={13} /> Jalankan
              </Button>
              <p className="text-[11px] leading-relaxed text-dim">
                Proses akan dihentikan saat GUI ditutup. Untuk jalan permanen di background, pasang sebagai Service di halaman Service.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
