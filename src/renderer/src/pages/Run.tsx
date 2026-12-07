import { useMemo, useState } from 'react'
import { IconPlayerPlay as Play } from '@tabler/icons-react'
import { useApp } from '../lib/app'
import { buildFlags, emptyValues, missingRequired, originFlags, runFlags, text, list, tunnelFlags, type FieldValues } from '../lib/fields'
import { Button, Card, CommandPreview, FlagForm, ListRow, NeedLogin, Notice, PageHeader, Tabs, TunnelSelect, inputClass, Banner } from '../components/ui'

type Mode = 'named' | 'token' | 'quick'

const quickSpecs = [
  text('name', 'Stable name (-n)', 'Quick / hostname', { hint: 'Create, route and run in one go' }),
  text('hostname', 'Hostname', 'Quick / hostname'),
  text('lb-pool', 'LB pool', 'Quick / hostname'),
  list('allowed-mail', 'Allowed emails (protected Quick Tunnel)', 'Quick / hostname', { eq: true, hint: 'One per line' }),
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
      <Banner art="moon" title="Run" description="Start cloudflared with any flag, as a one-off process." tint="#cf806d" />
      <PageHeader  />
      <NeedLogin />
      <Tabs
        tabs={[
          { id: 'named', label: 'Registered tunnel' },
          { id: 'token', label: 'With token' },
          { id: 'quick', label: 'Quick / one-off' }
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'token' && <Notice tone="info">Fill in the token under Credentials. This mode needs neither cert.pem nor a credentials file.</Notice>}
      {mode === 'quick' && (
        <Notice tone="info">
          Without a subcommand: <code>cloudflared tunnel --url http://localhost:8080</code> creates a temporary trycloudflare.com URL. No login needed.
        </Notice>
      )}
      {mode === 'named' && (
        <ListRow
          title="Tunnel"
          description="Leave empty and set 'tunnel:' in config.yml to use the default config."
          action={<TunnelSelect value={tunnel} onChange={setTunnel} />}
        />
      )}
      <FlagForm specs={specs} values={current} onChange={(next) => setValues({ ...values, [mode]: next })} openGroups={mode === 'quick' ? 2 : 0} />
      <Card title="Execution" className="mt-6">
        <ListRow title="Process label" action={<input className={inputClass} value={label} placeholder={mode === 'quick' ? 'quick tunnel' : tunnel ? `run ${tunnel}` : 'run'} onChange={(event) => setLabel(event.target.value)} />} />
        <div className="space-y-3 py-2">
          <CommandPreview args={args.map((arg, index) => (args[index - 1] === '--token' ? '***' : arg))} />
          {(needsTunnel || needsToken) && <p className="text-xs text-warn">{needsTunnel ? 'Select a tunnel before running.' : 'Fill in a token or token file under Credentials.'}</p>}
          {missing.length > 0 && <p className="text-xs text-warn">Required: {missing.map((spec) => spec.label).join(', ')}</p>}
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">The process stops when the GUI closes. To keep it running in the background, install it as a Service.</p>
            <Button
              variant="primary"
              disabled={!info?.version || needsTunnel || needsToken || missing.length > 0}
              onClick={() => startProc({ args, label: label || (mode === 'quick' ? 'quick tunnel' : `run ${tunnel || 'token'}`) })}
            >
              <Play size={13} /> Run
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
