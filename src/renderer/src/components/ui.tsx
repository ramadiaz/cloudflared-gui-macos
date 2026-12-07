import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Check, ChevronRight, Copy, FolderOpen, Loader2, X } from 'lucide-react'
import { api } from '../lib/api'
import { useApp } from '../lib/app'
import { formatCommand } from '../lib/format'
import type { FieldSpec, FieldValues } from '../lib/fields'

const buttonVariants = {
  default: 'border-border bg-transparent text-foreground hover:bg-secondary',
  primary: 'border-transparent bg-primary font-medium text-primary-foreground hover:bg-white disabled:bg-secondary disabled:text-dim disabled:opacity-100',
  danger: 'border-border bg-transparent text-destructive hover:border-destructive/60 hover:bg-destructive/10',
  ghost: 'border-transparent bg-transparent text-secondary-foreground hover:bg-secondary'
}

export const inputBase =
  'block rounded-lg border border-border bg-surface px-2.5 py-1.5 font-sans text-foreground placeholder:text-dim outline-none focus:border-ring disabled:opacity-50'

export const inputClass = `w-full ${inputBase}`

export const Button = ({
  variant = 'default',
  small,
  busy,
  className = '',
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonVariants; small?: boolean; busy?: boolean }) => (
  <button
    {...props}
    disabled={disabled || busy}
    className={`inline-flex items-center justify-center gap-1.5 rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      small ? 'px-2 py-1 text-xs' : 'px-3 py-1.5'
    } ${buttonVariants[variant]} ${className}`}
  >
    {busy && <Loader2 size={13} className="animate-spin" />}
    {children}
  </button>
)

export const Badge = ({ tone = 'neutral', children }: { tone?: 'ok' | 'warn' | 'error' | 'neutral' | 'brand'; children: ReactNode }) => {
  const tones = {
    ok: 'bg-ok/10 text-ok',
    warn: 'bg-warn/10 text-warn',
    error: 'bg-destructive/15 text-destructive',
    neutral: 'bg-secondary text-secondary-foreground',
    brand: 'bg-secondary text-foreground'
  }
  return <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] ${tones[tone]}`}>{children}</span>
}

export const PageHeader = ({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) => (
  <div className="mb-6 flex items-start justify-between gap-4">
    <div className="min-w-0">
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      {subtitle && <p className="mt-1 break-words text-[13px] text-muted-foreground">{subtitle}</p>}
    </div>
    <div className="flex shrink-0 items-center gap-2">{actions}</div>
  </div>
)

export const Card = ({ title, actions, children, className = '' }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`rounded-md border border-border/60 bg-card ${className}`}>
    {(title || actions) && (
      <header className="flex items-center justify-between px-4 pt-3.5">
        <h2 className="text-[13px] font-semibold text-foreground">{title}</h2>
        <div className="flex items-center gap-2">{actions}</div>
      </header>
    )}
    <div className={title || actions ? 'px-4 pb-4 pt-3' : 'p-4'}>{children}</div>
  </section>
)

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[11px] text-dim">{hint}</span>}
  </label>
)

export const Tabs = <T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void }) => (
  <div className="mb-5 flex gap-5">
    {tabs.map((tab) => (
      <button
        key={tab.id}
        onClick={() => onChange(tab.id)}
        className={`relative py-1.5 text-[13px] transition-colors ${
          value === tab.id ? 'text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-foreground' : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        {tab.label}
      </button>
    ))}
  </div>
)

export const Modal = ({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) => {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-background/80 p-8 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        className={`w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} rounded-lg border border-border bg-popover shadow-2xl`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between px-4 pt-3">
          <h2 className="min-w-0 truncate text-sm font-semibold text-foreground" title={title}>
            {title}
          </h2>
          <button onClick={onClose} className="-mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground">
            <X size={16} />
          </button>
        </header>
        <div className="p-4 pt-3">{children}</div>
      </div>
    </div>
  )
}

export const ConfirmButton = ({
  label,
  title,
  message,
  confirmLabel = 'Ya, lanjutkan',
  onConfirm,
  variant = 'danger',
  small,
  disabled,
  children
}: {
  label: ReactNode
  title: string
  message: ReactNode
  confirmLabel?: string
  onConfirm: () => void | Promise<void>
  variant?: 'default' | 'danger' | 'primary'
  small?: boolean
  disabled?: boolean
  children?: ReactNode
}) => {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <>
      <Button variant={variant} small={small} disabled={disabled} onClick={() => setOpen(true)}>
        {label}
      </Button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)}>
          <div className="space-y-3 text-secondary-foreground">
            <div>{message}</div>
            {children}
            <div className="flex justify-end gap-2 pt-2">
              <Button onClick={() => setOpen(false)}>Batal</Button>
              <Button
                variant={variant}
                busy={busy}
                onClick={async () => {
                  setBusy(true)
                  await onConfirm()
                  setBusy(false)
                  setOpen(false)
                }}
              >
                {confirmLabel}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

export const CopyButton = ({ text, small = true }: { text: string; small?: boolean }) => {
  const [done, setDone] = useState(false)
  return (
    <Button
      small={small}
      variant="ghost"
      onClick={async () => {
        await navigator.clipboard.writeText(text)
        setDone(true)
        setTimeout(() => setDone(false), 1200)
      }}
    >
      {done ? <Check size={13} className="text-ok" /> : <Copy size={13} />}
      {done ? 'Tersalin' : 'Salin'}
    </Button>
  )
}

export const CommandPreview = ({ args }: { args: string[] }) => {
  const { info } = useApp()
  const text = formatCommand(args, info?.binary ? 'cloudflared' : 'cloudflared')
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-1.5">
      <code className="selectable break-all font-mono text-xs text-ok">$ {text}</code>
      <CopyButton text={text} />
    </div>
  )
}

export const ResultView = ({ result }: { result: { code: number; stdout: string; stderr: string } | null }) => {
  if (!result) return null
  const output = [result.stdout.trim(), result.stderr.trim()].filter(Boolean).join('\n')
  return (
    <div className="rounded-md bg-surface">
      <div className="flex items-center justify-between px-3 pt-2 text-xs">
        <Badge tone={result.code === 0 ? 'ok' : 'error'}>exit {result.code}</Badge>
        <CopyButton text={output} />
      </div>
      <pre className="selectable max-h-96 overflow-auto whitespace-pre-wrap break-all p-3 font-mono text-xs text-secondary-foreground">{output || '(tidak ada output)'}</pre>
    </div>
  )
}

const levelTone = (line: string) => {
  if (/ ERR |\bERROR\b|\[error\]|"level":"error"/.test(line)) return 'text-destructive'
  if (/ WRN |\bWARN/.test(line) || /"level":"warn"/.test(line)) return 'text-warn'
  if (/ DBG |"level":"debug"/.test(line)) return 'text-muted-foreground'
  return 'text-secondary-foreground'
}

export const LogView = ({ text, filter = '', follow = true, height = 'h-96' }: { text: string; filter?: string; follow?: boolean; height?: string }) => {
  const ref = useRef<HTMLDivElement>(null)
  const lines = useMemo(() => {
    const all = text.split('\n')
    if (!filter) return all
    const needle = filter.toLowerCase()
    return all.filter((line) => line.toLowerCase().includes(needle))
  }, [text, filter])

  useEffect(() => {
    if (follow && ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [lines, follow])

  return (
    <div ref={ref} className={`selectable ${height} overflow-auto rounded-md bg-surface p-3 font-mono text-[11.5px] leading-relaxed`}>
      {lines.map((line, index) => (
        <div key={index} className={`whitespace-pre-wrap break-all ${levelTone(line)}`}>
          {line || ' '}
        </div>
      ))}
    </div>
  )
}

export const EmptyState = ({ children }: { children: ReactNode }) => <div className="px-4 py-8 text-center text-muted-foreground">{children}</div>

export const Notice = ({ tone = 'warn', children }: { tone?: 'warn' | 'error' | 'info'; children: ReactNode }) => {
  const tones = {
    warn: 'bg-warn/10 text-warn',
    error: 'bg-destructive/10 text-destructive',
    info: 'border border-border/60 text-secondary-foreground'
  }
  return <div className={`rounded-md px-3 py-2 ${tones[tone]}`}>{children}</div>
}

export const NeedLogin = () => {
  const { info, setPage } = useApp()
  if (!info || info.certExists) return null
  return (
    <div className="mb-4">
      <Notice>
        Belum login ke Cloudflare (cert.pem tidak ditemukan). Perintah manajemen tunnel butuh login.{' '}
        <button className="underline" onClick={() => setPage('system')}>
          Buka Sistem untuk login
        </button>
      </Notice>
    </div>
  )
}

export const TunnelSelect = ({ value, onChange, allowEmpty }: { value: string; onChange: (value: string) => void; allowEmpty?: boolean }) => {
  const { tunnels } = useApp()
  return (
    <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)}>
      {(allowEmpty || !value) && <option value="">{allowEmpty ? '(tidak ada)' : 'Pilih tunnel...'}</option>}
      {tunnels.map((tunnel) => (
        <option key={tunnel.id} value={tunnel.name}>
          {tunnel.name} ({tunnel.id.slice(0, 8)})
        </option>
      ))}
    </select>
  )
}

export const PathInput = ({ value, onChange, directory, placeholder }: { value: string; onChange: (value: string) => void; directory?: boolean; placeholder?: string }) => (
  <div className="flex gap-1.5">
    <input className={inputClass} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    <Button
      onClick={async () => {
        const picked = await api.pick(directory)
        if (picked) onChange(picked)
      }}
    >
      <FolderOpen size={14} />
    </Button>
  </div>
)

const FieldInput = ({ spec, value, onChange }: { spec: FieldSpec; value: string | boolean; onChange: (value: string | boolean) => void }) => {
  if (spec.kind === 'bool') {
    return (
      <label className="flex items-center gap-2 py-1.5">
        <input type="checkbox" className="accent-midground" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
        <span className="text-secondary-foreground">{spec.label}</span>
      </label>
    )
  }
  const stringValue = typeof value === 'string' ? value : ''
  let control: ReactNode
  if (spec.kind === 'select') {
    control = (
      <select className={inputClass} value={stringValue} onChange={(event) => onChange(event.target.value)}>
        {spec.options?.map((option) => (
          <option key={option} value={option}>
            {option || '(default)'}
          </option>
        ))}
      </select>
    )
  } else if (spec.kind === 'list') {
    control = <textarea rows={2} className={inputClass} value={stringValue} placeholder={spec.placeholder} onChange={(event) => onChange(event.target.value)} />
  } else if (spec.kind === 'path') {
    control = <PathInput value={stringValue} placeholder={spec.placeholder} onChange={onChange} />
  } else {
    control = (
      <input
        type={spec.kind === 'secret' ? 'password' : 'text'}
        className={inputClass}
        value={stringValue}
        placeholder={spec.placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }
  return (
    <Field label={spec.label} hint={spec.hint}>
      {control}
    </Field>
  )
}

export const FlagForm = ({
  specs,
  values,
  onChange,
  openGroups = 1
}: {
  specs: FieldSpec[]
  values: FieldValues
  onChange: (next: FieldValues) => void
  openGroups?: number
}) => {
  const groups = useMemo(() => {
    const map = new Map<string, FieldSpec[]>()
    specs.forEach((spec) => map.set(spec.group ?? 'Opsi', [...(map.get(spec.group ?? 'Opsi') ?? []), spec]))
    return [...map.entries()]
  }, [specs])

  return (
    <div className="border-t border-border/60">
      {groups.map(([group, items], index) => {
        const active = items.filter((item) => (item.kind === 'bool' ? values[item.name] === true : Boolean(values[item.name]))).length
        return (
          <details key={group} open={index < openGroups} className="border-b border-border/60">
            <summary className="flex items-center justify-between px-1 py-2.5 text-foreground hover:text-white">
              <span className="flex items-center gap-1.5">
                <ChevronRight size={13} className="text-dim" />
                {group}
              </span>
              {active > 0 && <Badge tone="brand">{active} aktif</Badge>}
            </summary>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-1 pb-4 pt-1">
              {items.map((spec) => (
                <div key={spec.name} className={spec.kind === 'list' || spec.kind === 'secret' ? 'col-span-2' : ''}>
                  <FieldInput spec={spec} value={values[spec.name] ?? ''} onChange={(value) => onChange({ ...values, [spec.name]: value })} />
                </div>
              ))}
            </div>
          </details>
        )
      })}
    </div>
  )
}

export const DataTable = ({ rows }: { rows: Record<string, unknown>[] }) => {
  const columns = useMemo(() => {
    const keys = new Set<string>()
    rows.forEach((row) => Object.entries(row).forEach(([key, value]) => typeof value !== 'object' && keys.add(key)))
    return [...keys]
  }, [rows])
  if (rows.length === 0) return <EmptyState>Tidak ada data</EmptyState>
  return (
    <div className="overflow-auto">
      <table className="w-full text-left text-xs">
        <thead className="text-muted-foreground">
          <tr>
            {columns.map((column) => (
              <th key={column} className="whitespace-nowrap px-3 py-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-border/60">
              {columns.map((column) => (
                <td key={column} className="selectable whitespace-nowrap px-3 py-2 font-mono text-secondary-foreground">
                  {String(row[column] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
