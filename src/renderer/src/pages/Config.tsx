import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Plus, RotateCcw, Save, ShieldCheck, Trash2 } from 'lucide-react'
import YAML from 'yaml'
import { api } from '../lib/api'
import { useApp, useExec } from '../lib/app'
import { Badge, Button, Card, Field, inputClass, Notice, PageHeader, ResultView, Tabs } from '../components/ui'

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
  { key: 'tunnel', label: 'Tunnel (ID atau nama)', kind: 'text' },
  { key: 'credentials-file', label: 'Credentials file', kind: 'text' },
  { key: 'protocol', label: 'Protokol', kind: 'select', options: ['', 'auto', 'quic', 'http2'] },
  { key: 'loglevel', label: 'Log level', kind: 'select', options: ['', 'debug', 'info', 'warn', 'error', 'fatal'] },
  { key: 'logfile', label: 'Log file', kind: 'text' },
  { key: 'metrics', label: 'Metrics address', kind: 'text', placeholder: '127.0.0.1:20241' },
  { key: 'edge-ip-version', label: 'Versi IP edge', kind: 'select', options: ['', 'auto', '4', '6'] },
  { key: 'region', label: 'Region', kind: 'select', options: ['', 'us'] },
  { key: 'retries', label: 'Retries', kind: 'text' },
  { key: 'grace-period', label: 'Grace period', kind: 'text' },
  { key: 'no-autoupdate', label: 'Matikan autoupdate', kind: 'bool' }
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
    <div className="grid grid-cols-3 gap-x-3 gap-y-2">
      {specs.map((spec) =>
        spec.kind === 'bool' ? (
          <label key={spec.key} className="flex items-center gap-2 pt-5 text-secondary-foreground">
            <input type="checkbox" className="accent-midground" checked={value[spec.key] === true} onChange={(event) => set(spec.key, event.target.checked)} />
            {spec.label}
          </label>
        ) : (
          <Field key={spec.key} label={spec.label}>
            {spec.kind === 'select' ? (
              <select className={inputClass} value={String(value[spec.key] ?? '')} onChange={(event) => set(spec.key, event.target.value)}>
                {spec.options?.map((option) => (
                  <option key={option} value={option}>
                    {option || '(default)'}
                  </option>
                ))}
              </select>
            ) : (
              <input className={inputClass} placeholder={spec.placeholder} value={String(value[spec.key] ?? '')} onChange={(event) => set(spec.key, event.target.value === '' ? '' : coerce(event.target.value))} />
            )}
          </Field>
        )
      )}
    </div>
  )
}

const RuleTester = ({ path, dirty }: { path: string; dirty: boolean }) => {
  const { busy, result, execute } = useExec()
  const [url, setUrl] = useState('https://')
  return (
    <Card title="Tes rule ingress">
      <div className="space-y-3">
        {dirty && <Notice>Ada perubahan yang belum disimpan. Pengetesan memakai file di disk.</Notice>}
        <div className="flex gap-2">
          <input className={inputClass} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://app.example.com/path" />
          <Button busy={busy} onClick={() => execute(['tunnel', '--config', path, 'ingress', 'rule', url])}>
            Tes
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
    if (parseError) return notify('YAML tidak valid, perbaiki dulu', 'error')
    await api.writeFile(path, raw)
    setOriginal(raw)
    setExists(true)
    notify(`Tersimpan di ${path} (backup .bak dibuat)`, 'ok')
    reloadInfo()
  }

  const catchAllOk = ingress.length > 0 && !ingress[ingress.length - 1].hostname && !ingress[ingress.length - 1].path

  return (
    <div>
      <PageHeader
        title="Config & Ingress"
        subtitle={path}
        actions={
          <>
            <Button disabled={!dirty} onClick={() => load(path)}>
              <RotateCcw size={13} /> Reset
            </Button>
            <Button busy={validator.busy} onClick={validate}>
              <ShieldCheck size={13} /> Validasi
            </Button>
            <Button variant="primary" disabled={!dirty || Boolean(parseError)} onClick={save}>
              <Save size={13} /> Simpan
            </Button>
          </>
        }
      />
      {!exists && <div className="mb-3"><Notice tone="info">File belum ada. Menyimpan akan membuatnya.</Notice></div>}
      {parseError && <div className="mb-3"><Notice tone="error">YAML error: {parseError}</Notice></div>}
      {dirty && <div className="mb-3"><Badge tone="warn">belum disimpan</Badge></div>}
      <p className="mb-3 text-[11px] text-dim">Komentar di YAML hilang saat diedit lewat tab Visual. Backup otomatis disimpan sebagai config.yml.bak.</p>
      <Tabs
        tabs={[
          { id: 'visual', label: 'Visual' },
          { id: 'yaml', label: 'YAML mentah' },
          { id: 'files', label: 'Folder cloudflared' }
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
          className="selectable h-[560px] w-full resize-none rounded-md border border-border bg-surface p-3 font-mono text-xs text-foreground outline-none focus:border-ring"
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
        />
      )}
      {tab === 'files' && (
        <Card>
          <div>
            {files.map((file) => (
              <div key={file.path} className="flex items-center justify-between border-t border-border/60 py-2.5 first:border-t-0">
                <span className="font-mono text-xs text-secondary-foreground">{file.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-dim">{file.size} B</span>
                  <Button small onClick={() => api.reveal(file.path)}>
                    Tampilkan di Finder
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
        <div className="space-y-4">
          <Card title="Global">
            <KeyEditor specs={globalKeys} value={doc} onChange={update} />
            <label className="mt-3 flex items-center gap-2 text-secondary-foreground">
              <input
                type="checkbox"
                className="accent-midground"
                checked={warpEnabled}
                onChange={(event) => {
                  const next = { ...doc }
                  if (event.target.checked) next['warp-routing'] = { enabled: true }
                  else delete next['warp-routing']
                  update(next)
                }}
              />
              warp-routing (izinkan traffic WARP ke private network)
            </label>
          </Card>
          <Card
            title={`Ingress rules (${ingress.length})`}
            actions={
              <Button small onClick={() => setIngress([...ingress.slice(0, catchAllOk ? -1 : undefined), { hostname: '', service: 'http://localhost:8080' }, ...(catchAllOk ? ingress.slice(-1) : [])])}>
                <Plus size={12} /> Rule
              </Button>
            }
          >
            {!catchAllOk && <div className="mb-3"><Notice>Rule terakhir harus catch-all tanpa hostname/path, mis. <code>http_status:404</code>.</Notice></div>}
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
                  <div key={index} className="border-t border-border/60 py-3 first:border-t-0">
                    <div className="grid grid-cols-[1fr_1fr_1.2fr_auto] items-end gap-2 [&_button]:h-[34px]">
                      <Field label="Hostname">
                        <input className={inputClass} value={String(rule.hostname ?? '')} placeholder="app.example.com atau *.example.com" onChange={(event) => patch('hostname', event.target.value)} />
                      </Field>
                      <Field label="Path (regex)">
                        <input className={inputClass} value={String(rule.path ?? '')} onChange={(event) => patch('path', event.target.value)} />
                      </Field>
                      <Field label="Service">
                        <input className={inputClass} value={String(rule.service ?? '')} placeholder="http://localhost:8080" onChange={(event) => patch('service', event.target.value)} />
                      </Field>
                      <div className="flex gap-1">
                        <Button small disabled={index === 0} onClick={() => move(index - 1)}>
                          <ArrowUp size={12} />
                        </Button>
                        <Button small disabled={index === ingress.length - 1} onClick={() => move(index + 1)}>
                          <ArrowDown size={12} />
                        </Button>
                        <Button small onClick={() => setExpanded(expanded === index ? null : index)}>
                          {Object.keys(ruleOrigin).length > 0 && <Check size={12} />} Origin
                        </Button>
                        <Button small variant="danger" onClick={() => setIngress(ingress.filter((_, position) => position !== index))}>
                          <Trash2 size={12} />
                        </Button>
                      </div>
                    </div>
                    {expanded === index && (
                      <div className="mt-3 border-t border-border/60 pt-3">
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
          <Card title="originRequest default (semua rule)">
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
