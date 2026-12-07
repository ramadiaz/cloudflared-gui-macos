import { useMemo, useState } from 'react'
import { IconPlayerPlay as Play } from '@tabler/icons-react'
import { useApp, useExec } from '../lib/app'
import { Button, Card, CommandPreview, Field, inputClass, Notice, PageHeader, ResultView, Tabs, Banner } from '../components/ui'

const Section = ({ children }: { children: React.ReactNode }) => <div className="space-y-3">{children}</div>

const LoginTab = () => {
  const { busy, result, execute } = useExec()
  const [url, setUrl] = useState('')
  const [app, setApp] = useState('')
  const [quiet, setQuiet] = useState(false)
  const [noVerbose, setNoVerbose] = useState(false)
  const [autoClose, setAutoClose] = useState(false)
  const args = ['access', 'login', ...(quiet ? ['-q'] : []), ...(noVerbose ? ['--no-verbose'] : []), ...(autoClose ? ['--auto-close'] : []), ...(app ? ['--app', app] : []), url || 'URL']
  return (
    <Section>
      <Field label="Access app URL">
        <input className={inputClass} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://internal.example.com" />
      </Field>
      <Field label="--app (optional)">
        <input className={inputClass} value={app} onChange={(event) => setApp(event.target.value)} />
      </Field>
      {[
        ['Quiet mode (-q)', quiet, setQuiet],
        ['Print JWT only (--no-verbose)', noVerbose, setNoVerbose],
        ['Close auth page automatically (--auto-close)', autoClose, setAutoClose]
      ].map(([label, value, setter]) => (
        <label key={label as string} className="flex items-center gap-2 text-secondary-foreground">
          <input type="checkbox"  checked={value as boolean} onChange={(event) => (setter as (value: boolean) => void)(event.target.checked)} />
          {label as string}
        </label>
      ))}
      <Notice tone="info">A browser opens for authentication. Wait until it finishes.</Notice>
      <CommandPreview args={args} />
      <Button variant="primary" busy={busy} disabled={!url} onClick={() => execute(args, { timeoutMs: 300_000 })}>
        Login
      </Button>
      <ResultView result={result} />
    </Section>
  )
}

const TokenTab = () => {
  const { busy, result, execute } = useExec()
  const [url, setUrl] = useState('')
  const [app, setApp] = useState('')
  const args = ['access', 'token', ...(app ? ['--app', app] : []), url || 'URL']
  return (
    <Section>
      <Field label="Access app URL">
        <input className={inputClass} value={url} onChange={(event) => setUrl(event.target.value)} />
      </Field>
      <Field label="--app (optional)">
        <input className={inputClass} value={app} onChange={(event) => setApp(event.target.value)} />
      </Field>
      <CommandPreview args={args} />
      <Button variant="primary" busy={busy} disabled={!url} onClick={() => execute(args)}>
        Get token
      </Button>
      <ResultView result={result} />
    </Section>
  )
}

const CurlTab = () => {
  const { busy, result, execute } = useExec()
  const [url, setUrl] = useState('')
  const [allow, setAllow] = useState(false)
  const [extra, setExtra] = useState('')
  const extraArgs = useMemo(() => extra.split(/\s+/).filter(Boolean), [extra])
  const args = ['access', 'curl', ...(allow ? ['--allow-request'] : []), url || 'URL', ...extraArgs]
  return (
    <Section>
      <Field label="URL">
        <input className={inputClass} value={url} onChange={(event) => setUrl(event.target.value)} />
      </Field>
      <Field label="Extra curl arguments" hint="Separated by spaces, e.g. -X POST. Quotes are not supported. Use a terminal for complex cases.">
        <input className={inputClass} value={extra} onChange={(event) => setExtra(event.target.value)} placeholder="-i -s" />
      </Field>
      <label className="flex cursor-pointer flex-row-reverse items-center justify-between gap-4 py-2 text-[0.8125rem] text-foreground">
        <input type="checkbox"  checked={allow} onChange={(event) => setAllow(event.target.checked)} />
        --allow-request (-ar)
      </label>
      <CommandPreview args={args} />
      <Button variant="primary" busy={busy} disabled={!url} onClick={() => execute(args, { timeoutMs: 120_000 })}>
        Run curl
      </Button>
      <ResultView result={result} />
    </Section>
  )
}

const ForwardTab = () => {
  const { startProc } = useApp()
  const [kind, setKind] = useState('tcp')
  const [hostname, setHostname] = useState('')
  const [listener, setListener] = useState('127.0.0.1:2222')
  const [destination, setDestination] = useState('')
  const [headers, setHeaders] = useState('')
  const [tokenId, setTokenId] = useState('')
  const [tokenSecret, setTokenSecret] = useState('')
  const [level, setLevel] = useState('')
  const args = [
    'access',
    kind,
    '--hostname',
    hostname || 'HOSTNAME',
    '--url',
    listener || 'HOST:PORT',
    ...(destination ? ['--destination', destination] : []),
    ...headers.split('\n').map((header) => header.trim()).filter(Boolean).flatMap((header) => ['--header', header]),
    ...(tokenId ? ['--service-token-id', tokenId] : []),
    ...(tokenSecret ? ['--service-token-secret', tokenSecret] : []),
    ...(level ? ['--log-level', level] : [])
  ]
  const presets: Record<string, string> = { tcp: '127.0.0.1:9210', ssh: '127.0.0.1:2222', rdp: '127.0.0.1:3389', smb: '127.0.0.1:445' }
  return (
    <Section>
      <div className="flex gap-2">
        {Object.keys(presets).map((item) => (
          <Button
            key={item}
            small
            variant={kind === item ? 'primary' : 'default'}
            onClick={() => {
              setKind(item)
              setListener(presets[item])
            }}
          >
            {item}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="App hostname (-T)">
          <input className={inputClass} value={hostname} onChange={(event) => setHostname(event.target.value)} placeholder="ssh.example.com" />
        </Field>
        <Field label="Local listener (-L)">
          <input className={inputClass} value={listener} onChange={(event) => setListener(event.target.value)} />
        </Field>
        <Field label="Destination (optional)" hint="Destination server address behind the tunnel">
          <input className={inputClass} value={destination} onChange={(event) => setDestination(event.target.value)} />
        </Field>
        <Field label="Log level">
          <select className={inputClass} value={level} onChange={(event) => setLevel(event.target.value)}>
            {['', 'debug', 'info', 'warn', 'error', 'fatal'].map((item) => (
              <option key={item} value={item}>
                {item || '(default)'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Service token ID">
          <input className={inputClass} value={tokenId} onChange={(event) => setTokenId(event.target.value)} />
        </Field>
        <Field label="Service token secret">
          <input className={inputClass} type="password" value={tokenSecret} onChange={(event) => setTokenSecret(event.target.value)} />
        </Field>
      </div>
      <Field label="Extra headers (-H), one per line">
        <textarea rows={2} className={inputClass} value={headers} onChange={(event) => setHeaders(event.target.value)} />
      </Field>
      <CommandPreview args={args.map((arg, index) => (args[index - 1] === '--service-token-secret' ? '***' : arg))} />
      <Button variant="primary" disabled={!hostname} onClick={() => startProc({ args, label: `access ${kind} ${hostname}` })}>
        <Play size={13} /> Start forward
      </Button>
    </Section>
  )
}

const SshTab = () => {
  const config = useExec()
  const gen = useExec()
  const [hostname, setHostname] = useState('')
  const [short, setShort] = useState(false)
  const configArgs = ['access', 'ssh-config', '--hostname', hostname || 'HOSTNAME', ...(short ? ['--short-lived-cert'] : [])]
  const genArgs = ['access', 'ssh-gen', '--hostname', hostname || 'HOSTNAME']
  return (
    <Section>
      <Field label="Hostname">
        <input className={inputClass} value={hostname} onChange={(event) => setHostname(event.target.value)} />
      </Field>
      <label className="flex cursor-pointer flex-row-reverse items-center justify-between gap-4 py-2 text-[0.8125rem] text-foreground">
        <input type="checkbox"  checked={short} onChange={(event) => setShort(event.target.checked)} />
        Short-lived certificate
      </label>
      <div className="flex gap-2">
        <Button busy={config.busy} disabled={!hostname} onClick={() => config.execute(configArgs)}>
          Generate ssh-config example
        </Button>
        <Button busy={gen.busy} disabled={!hostname} onClick={() => gen.execute(genArgs)}>
          ssh-gen (short-lived certificate)
        </Button>
      </div>
      <ResultView result={config.result} />
      <ResultView result={gen.result} />
    </Section>
  )
}

export const AccessPage = () => {
  const [tab, setTab] = useState<'login' | 'token' | 'curl' | 'forward' | 'ssh'>('login')
  return (
    <div>
      <Banner art="bottom" title="Access" description="Zero Trust Access helpers, tokens and SSH." tint="#cf806d" />
      <PageHeader  />
      <Tabs
        tabs={[
          { id: 'login', label: 'Login' },
          { id: 'token', label: 'Token' },
          { id: 'curl', label: 'Curl' },
          { id: 'forward', label: 'TCP / SSH / RDP / SMB' },
          { id: 'ssh', label: 'SSH config' }
        ]}
        value={tab}
        onChange={setTab}
      />
      <Card>
        {tab === 'login' && <LoginTab />}
        {tab === 'token' && <TokenTab />}
        {tab === 'curl' && <CurlTab />}
        {tab === 'forward' && <ForwardTab />}
        {tab === 'ssh' && <SshTab />}
      </Card>
    </div>
  )
}
