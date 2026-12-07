import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconArrowDown as ArrowDown, IconArrowUp as ArrowUp, IconCheck as Check, IconPlus as Plus, IconRotate2 as RotateCcw, IconDeviceFloppy as Save, IconShieldCheck as ShieldCheck, IconTrash as Trash2 } from '@tabler/icons-react'
import YAML from 'yaml'
import { api } from '../lib/api'
import { useApp, useExec } from '../lib/app'
import { Badge, Button, Card, Field, inputClass, ListRow, Notice, PageHeader, ResultView, Tabs, Banner } from '../components/ui'

type Obj = Record<string, unknown>

const originKeys: { key: string; label: string; kind: 'text' | 'bool' | 'select'; options?: string[]; placeholder?: string }[] = [
  { key: 'connectTimeout', label: 'Connect timeout', kind: 'text', placeholder: '30s' },
  { key: 'tlsTimeout', label: 'TLS timeout', kind: 'text', placeholder: '10s' },
  { key: 'tcpKeepAlive', label: 'TCP keepalive', kind: 'text', placeholder: '30s' },
  { key: 'keepAliveConnections', label: 'Keepalive connections', kind: 'text', placeholder: '100' },
  { key: 'keepAliveTimeout', label: 'Keepalive timeout', kind: 'text', placeholder: '90s' },
  { key: 'httpHostHeader', label: 'HTTP Host header', kind: 'text' },
  { key: 'originServerName', label: 'Origin server name', kind: 'text' },
  { key: 'caPool', label: 'CA pool', kind: 'text' },
  { key: 'proxyAddress', label: 'Proxy address', kind: 'text' },
  { key: 'proxyPort', label: 'Proxy port', kind: 'text' },
  { key: 'proxyType', label: 'Proxy type', kind: 'select', options: ['', 'socks'] },
  { key: 'noTLSVerify', label: 'No TLS verify', kind: 'bool' },
  { key: 'noHappyEyeballs', label: 'No happy eyeballs', kind: 'bool' },
  { key: 'disableChunkedEncoding', label: 'Disable chunked encoding', kind: 'bool' },
  { key: 'http2Origin', label: 'HTTP/2 origin', kind: 'bool' },
  { key: 'bastionMode', label: 'Bastion mode', kind: 'bool' }
]

const globalKeys: { key: string; label: string; kind: 'text' | 'bool' | 'select'; options?: string[]; placeholder?: string }[] = [
  { key: 'tunnel', label: 'Tunnel (ID or name)', kind: 'text' },
  { key: 'credentials-file', label: 'Credentials file', kind: 'text' },
  { key: 'protocol', label: 'Protocol', kind: 'select', options: ['', 'auto', 'quic', 'http2'] },
  { key: 'loglevel', label: 'Log level', kind: 'select', options: ['', 'debug', 'info', 'warn', 'error', 'fatal'] },
  { key: 'logfile', label: 'Log file', kind: 'text' },
  { key: 'metrics', label: 'Metrics address', kind: 'text', placeholder: '127.0.0.1:20241' },
  { key: 'edge-ip-version', label: 'Edge IP version', kind: 'select', options: ['', 'auto', '4', '6'] },
  { key: 'region', label: 'Region', kind: 'select', options: ['', 'us'] },
  { key: 'retries', label: 'Retries', kind: 'text' },
  { key: 'grace-period', label: 'Grace period', kind: 'text' },
  { key: 'no-autoupdate', label: 'Disable autoupdate', kind: 'bool' }
]

const coerce = (value: string) => {
  if (value === 'true') return true
  if (value === 'false') return false
  return /^\d+$/.test(value) ? Number(value) : value
}

const KeyEditor = ({
  specs,
  value,
  onChange
}: {
  specs: typeof originKeys
  value: Obj
  onChange: (next: Obj) => void
}) => {
  const set = (key: string, next: unknown) => {
    const copy = { ...value }
    if (next === '' || next === false || next === undefined) delete copy[key]
    else copy[key] = next
    onChange(copy)
  }
  return (
    <div>
      {specs.map((spec) =>
        spec.kind === 'bool' ? (
          <ListRow
            key={spec.key}
            title={spec.label}
            action={<input type="checkbox" checked={value[spec.key] === true} onChange={(event) => set(spec.key, event.target.checked)} />}
          />
        ) : (
          <ListRow
            key={spec.key}
            title={spec.label}
            action={
              spec.kind === 'select' ? (
                <select className={inputClass} value={String(value[spec.key] ?? '')} onChange={(event) => set(spec.key, event.target.value)}>
                  {spec.options?.map((option) => (
                    <option key={option} value={option}>
                      {option || '(default)'}
                    </option>
                  ))}
                </select>
              ) : (
                <input className={inputClass} placeholder={spec.placeholder} value={String(value[spec.key] ?? '')} onChange={(event) => set(spec.key, event.target.value === '' ? '' : coerce(event.target.value))} />
              )
            }
          />
        )
      )}
    </div>
  )
}

const RuleTester = ({ path, dirty }: { path: string; dirty: boolean }) => {
  const { busy, result, execute } = useExec()
  const [url, setUrl] = useState('https://')
  return (
    <Card title="Test ingress rule">
      <div className="space-y-3">
        {dirty && <Notice>You have unsaved changes. Tests use the file on disk.</Notice>}
        <div className="flex gap-2">
          <input className={inputClass} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://app.example.com/path" />
          <Button busy={busy} onClick={() => execute(['tunnel', '--config', path, 'ingress', 'rule', url])}>
            Test
          </Button>
        </div>
        <ResultView result={result} />
      </div>
    </Card>
  )
}

export const ConfigPage = () => {
  const { info, notify, reloadInfo } = useApp()
  const validator = useExec()
  const [path, setPath] = useState('')
  const [tab, setTab] = useState<'visual' | 'yaml' | 'files'>('visual')
  const [raw, setRaw] = useState('')
  const [original, setOriginal] = useState('')
  const [parseError, setParseError] = useState('')
  const [exists, setExists] = useState(true)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [files, setFiles] = useState<{ name: string; path: string; size: number }[]>([])

  const load = useCallback(
    async (target: string) => {
      const found = await api.fileExists(target)
      setExists(found)
      const content = found ? await api.readFile(target) : 'ingress:\n  - service: http_status:404\n'
      setRaw(content)
      setOriginal(found ? content : '')
      setParseError('')
    },
    []
  )

  useEffect(() => {
    if (info && !path) {
      setPath(info.configPath)
      load(info.configPath)
      api.listDir(info.cloudflaredDir).then(setFiles)
    }
  }, [info, path, load])

  const doc = useMemo<Obj>(() => {
    try {
      const parsed = YAML.parse(raw)
      return parsed && typeof parsed === 'object' ? (parsed as Obj) : {}
    } catch {
      return {}
    }
  }, [raw])

  useEffect(() => {
    try {
      YAML.parse(raw)
      setParseError('')
    } catch (error) {
      setParseError((error as Error).message)
    }
  }, [raw])

  const update = (next: Obj) => setRaw(YAML.stringify(next, { lineWidth: 0 }))

  const ingress = (Array.isArray(doc.ingress) ? doc.ingress : []) as Obj[]
  const setIngress = (rules: Obj[]) => update({ ...doc, ingress: rules })
  const originRequest = (doc.originRequest && typeof doc.originRequest === 'object' ? doc.originRequest : {}) as Obj
  const warpEnabled = (doc['warp-routing'] as Obj | undefined)?.enabled === true
  const dirty = raw !== original

  const validate = async () => {
    const payload: Obj = { ingress: doc.ingress ?? [] }
    if (doc.originRequest) payload.originRequest = doc.originRequest
    if (doc['warp-routing']) payload['warp-routing'] = doc['warp-routing']
    return validator.execute(['tunnel', 'ingress', 'validate', '--json', JSON.stringify(payload)])
  }

  const save = async () => {
    if (parseError) return notify('Invalid YAML, fix it first', 'error')
    await api.writeFile(path, raw)
    setOriginal(raw)
    setExists(true)
    notify(`Saved to ${path} (.bak backup created)`, 'ok')
    reloadInfo()
  }

  const catchAllOk = ingress.length > 0 && !ingress[ingress.length - 1].hostname && !ingress[ingress.length - 1].path

  return (
    <div>
      <Banner art="face" title="Config & Ingress" description="Edit config.yml and the ingress rules for your hostnames." tint="#5b86d6" />
      <PageHeader
        subtitle={path}
        actions={
          <>
            <Button disabled={!dirty} onClick={() => load(path)}>
              <RotateCcw size={13} /> Reset
            </Button>
            <Button busy={validator.busy} onClick={validate}>
              <ShieldCheck size={13} /> Validate
            </Button>
            <Button variant="primary" disabled={!dirty || Boolean(parseError)} onClick={save}>
              <Save size={13} /> Save
            </Button>
          </>
        }
      />
      {!exists && <div className="mb-3"><Notice tone="info">File does not exist yet. Saving will create it.</Notice></div>}
      {parseError && <div className="mb-3"><Notice tone="error">YAML error: {parseError}</Notice></div>}
      {dirty && <div className="mb-3"><Badge tone="warn">unsaved</Badge></div>}
      <p className="mb-3 text-[11px] text-dim">YAML comments are lost when editing through the Visual tab. A backup is saved automatically as config.yml.bak.</p>
      <Tabs
        tabs={[
          { id: 'visual', label: 'Visual' },
          { id: 'yaml', label: 'Raw YAML' },
          { id: 'files', label: 'cloudflared folder' }
        ]}
        value={tab}
        onChange={setTab}
      />
      {validator.result && (
        <div className="mb-4">
          <ResultView result={validator.result} />
        </div>
      )}
      {tab === 'yaml' && (
        <textarea
          spellCheck={false}
          className="selectable field h-[560px] w-full resize-none rounded-lg p-3 font-mono text-xs text-foreground"
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
        />
      )}
      {tab === 'files' && (
        <Card>
          <div>
            {files.map((file) => (
              <div key={file.path} className="flex items-center justify-between py-2">
                <span className="font-mono text-xs text-secondary-foreground">{file.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-dim">{file.size} B</span>
                  <Button small onClick={() => api.reveal(file.path)}>
                    Show in Finder
                  </Button>
                  {/\.ya?ml$/.test(file.name) && (
                    <Button
                      small
                      onClick={() => {
                        setPath(file.path)
                        load(file.path)
                        setTab('visual')
                      }}
                    >
                      Edit
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      {tab === 'visual' && (
        <div>
          <Card title="Global">
            <KeyEditor specs={globalKeys} value={doc} onChange={update} />
            <ListRow
              title="WARP routing"
              description="Allow WARP traffic to reach the private network (warp-routing)."
              action={
                <input
                  type="checkbox"
                  checked={warpEnabled}
                  onChange={(event) => {
                  const next = { ...doc }
                  if (event.target.checked) next['warp-routing'] = { enabled: true }
                  else delete next['warp-routing']
                  update(next)
                }}
                />
              }
            />
          </Card>
          <Card
            title={`Ingress rules (${ingress.length})`}
            actions={
              <Button small onClick={() => setIngress([...ingress.slice(0, catchAllOk ? -1 : undefined), { hostname: '', service: 'http://localhost:8080' }, ...(catchAllOk ? ingress.slice(-1) : [])])}>
                <Plus size={12} /> Rule
              </Button>
            }
          >
            {!catchAllOk && <div className="mb-3"><Notice>The last rule must be a catch-all without hostname/path, e.g. <code>http_status:404</code>.</Notice></div>}
            <div className="space-y-2">
              {ingress.map((rule, index) => {
                const move = (to: number) => {
                  const copy = [...ingress]
                  copy.splice(to, 0, copy.splice(index, 1)[0])
                  setIngress(copy)
                }
                const patch = (key: string, value: string) => {
                  const copy = [...ingress]
                  const next = { ...rule }
                  if (value === '') delete next[key]
                  else next[key] = value
                  copy[index] = next
                  setIngress(copy)
                }
                const ruleOrigin = (rule.originRequest && typeof rule.originRequest === 'object' ? rule.originRequest : {}) as Obj
                return (
                  <div key={index} className="py-3">
                    <div className="grid grid-cols-[1fr_1fr_1.2fr_auto] items-end gap-3 [&_button]:h-8 [&_button]:px-2.5">
                      <Field label="Hostname">
                        <input className={inputClass} value={String(rule.hostname ?? '')} placeholder="app.example.com or *.example.com" onChange={(event) => patch('hostname', event.target.value)} />
                      </Field>
                      <Field label="Path (regex)">
                        <input className={inputClass} value={String(rule.path ?? '')} onChange={(event) => patch('path', event.target.value)} />
                      </Field>
                      <Field label="Service">
                        <input className={inputClass} value={String(rule.service ?? '')} placeholder="http://localhost:8080" onChange={(event) => patch('service', event.target.value)} />
                      </Field>
                      <div className="flex items-center gap-1">
                        <Button small variant="ghost" disabled={index === 0} onClick={() => move(index - 1)}>
                          <ArrowUp size={12} />
                        </Button>
                        <Button small variant="ghost" disabled={index === ingress.length - 1} onClick={() => move(index + 1)}>
                          <ArrowDown size={12} />
                        </Button>
                        <Button small variant="ghost" onClick={() => setExpanded(expanded === index ? null : index)}>
                          {Object.keys(ruleOrigin).length > 0 && <Check size={12} />} Origin settings
                        </Button>
                        <Button small variant="ghost" className="text-destructive" onClick={() => setIngress(ingress.filter((_, position) => position !== index))}>
                          <Trash2 size={12} />
                        </Button>
                      </div>
                    </div>
                    {expanded === index && (
                      <div className="mt-3">
                        <KeyEditor
                          specs={originKeys}
                          value={ruleOrigin}
                          onChange={(next) => {
                            const copy = [...ingress]
                            const updated = { ...rule }
                            if (Object.keys(next).length === 0) delete updated.originRequest
                            else updated.originRequest = next
                            copy[index] = updated
                            setIngress(copy)
                          }}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>
          <Card title="Default origin settings (all rules)">
            <KeyEditor
              specs={originKeys}
              value={originRequest}
              onChange={(next) => {
                const copy = { ...doc }
                if (Object.keys(next).length === 0) delete copy.originRequest
                else copy.originRequest = next
                update(copy)
              }}
            />
          </Card>
          <RuleTester path={path} dirty={dirty} />
        </div>
      )}
    </div>
  )
}
