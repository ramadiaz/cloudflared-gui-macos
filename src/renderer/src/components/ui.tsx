import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { IconCheck as Check, IconChevronRight as ChevronRight, IconCopy as Copy, IconFolderOpen as FolderOpen, IconLoader2 as Loader2, IconX as X, IconDots as Dots } from '@tabler/icons-react'
import { api } from '../lib/api'
import { useApp } from '../lib/app'
import { formatCommand } from '../lib/format'
import type { FieldSpec, FieldValues } from '../lib/fields'

const buttonVariants = {
  default: 'bg-transparent text-foreground shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ui-stroke-secondary)_50%,transparent)] hover:bg-secondary',
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
  danger: 'bg-transparent text-destructive shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ui-stroke-secondary)_50%,transparent)] hover:bg-destructive/10',
  ghost: 'text-secondary-foreground hover:bg-secondary hover:text-foreground'
}

export const inputBase =
  'field block h-8 rounded-[4px] px-2.5 text-foreground placeholder:text-muted-foreground outline-none disabled:opacity-50'

export const inputClass = `w-full ${inputBase}`
export const textareaClass = `w-full ${inputBase.replace('h-8 ', '')} py-1.5`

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
    className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2.5px] text-xs font-medium leading-4 transition-all duration-100 disabled:pointer-events-none disabled:opacity-50 ${
      small ? 'px-2 py-0.5 text-[0.6875rem]' : 'px-3 py-1.5'
    } ${buttonVariants[variant]} ${className}`}
  >
    {busy && <Loader2 size={12} className="animate-spin" />}
    {children}
  </button>
)

export const Badge = ({ tone = 'neutral', children }: { tone?: 'ok' | 'warn' | 'error' | 'neutral' | 'brand'; children: ReactNode }) => {
  const tones = {
    ok: 'bg-ok/12 text-ok',
    warn: 'bg-warn/10 text-warn',
    error: 'bg-destructive/15 text-destructive',
    neutral: 'bg-muted text-secondary-foreground',
    brand: 'bg-secondary text-foreground'
  }
  return <span className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[0.6875rem] font-medium ${tones[tone]}`}>{children}</span>
}

export const Banner = ({ art, title, description, tint = '#9fb0cf' }: { art: 'top' | 'bottom' | 'moon' | 'phases' | 'face' | 'rock'; title: string; description: string; tint?: string }) => (
  <section className="tile relative mb-6 flex min-h-28 flex-col justify-center overflow-hidden px-5 py-4" style={{ ['--tile-tint' as string]: tint }}>
    <div className={`banner-art art-banner-${art}`} />
    <div className="relative max-w-lg">
      <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="mt-1 text-[0.8125rem] text-[var(--ui-text-secondary)]">{description}</p>
    </div>
  </section>
)

export const PageHeader = ({ subtitle, actions }: { subtitle?: string; actions?: ReactNode }) =>
  subtitle || actions ? (
    <div className="mb-6 flex min-h-7 items-center justify-between gap-4">
      <p className="min-w-0 break-all font-mono text-[0.6875rem] leading-4 text-muted-foreground">{subtitle}</p>
      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  ) : null

export const Card = ({ title, actions, children, className = '' }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`mb-6 ${className}`}>
    {(title || actions) && (
      <header className="mb-2 flex items-center justify-between gap-2 pt-2">
        <h2 className="text-[0.8125rem] font-medium text-foreground">{title}</h2>
        <div className="flex items-center gap-2">{actions}</div>
      </header>
    )}
    {children}
  </section>
)

export const ListRow = ({ title, description, action, below, wide }: { title: ReactNode; description?: ReactNode; action?: ReactNode; below?: ReactNode; wide?: boolean }) => (
  <div className="@container">
    <div className={`grid gap-3 py-3 ${wide ? '' : '@2xl:grid-cols-[minmax(0,1fr)_minmax(15rem,22rem)] @2xl:items-center'}`}>
      <div className="min-w-0">
        <div className="text-[0.8125rem] font-medium text-foreground">{title}</div>
        {description && <div className="mt-1 text-xs leading-4 text-muted-foreground">{description}</div>}
        {below}
      </div>
      {!wide && action && <div className="flex min-w-0 flex-wrap items-center gap-2 @2xl:justify-end">{action}</div>}
    </div>
  </div>
)

export const Menu = ({ items }: { items: { label: string; icon?: ReactNode; danger?: boolean; separated?: boolean; onClick: () => void }[] }) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (event: MouseEvent) => !ref.current?.contains(event.target as Node) && setOpen(false)
    const key = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <Button small variant="ghost" aria-label="More actions" onClick={() => setOpen(!open)}>
        <Dots size={14} />
      </Button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 min-w-48 whitespace-nowrap rounded-lg border border-border bg-popover p-1 text-xs shadow-md backdrop-blur-md">
          {items.map((item) => (
            <div key={item.label}>
              {item.separated && <div className="mx-1 my-1 h-px bg-border" />}
              <button
                className={`flex h-7 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-secondary ${item.danger ? 'text-destructive' : 'text-foreground'}`}
                onClick={() => {
                  setOpen(false)
                  item.onClick()
                }}
              >
                {item.icon}
                {item.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-medium text-secondary-foreground">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[11px] text-dim">{hint}</span>}
  </label>
)

export const Tabs = <T extends string>({ tabs, value, onChange, className = 'mb-5' }: { tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void; className?: string }) => (
  <div className={`inline-grid w-fit auto-cols-max grid-flow-col gap-0.5 rounded-[5px] bg-muted p-0.5 ${className}`}>
    {tabs.map((tab) => (
      <button
        key={tab.id}
        onClick={() => onChange(tab.id)}
        aria-pressed={value === tab.id}
        className={`flex items-center justify-center rounded-[3px] px-2.5 py-0.5 text-[0.6875rem] font-medium transition-colors ${
          value === tab.id ? 'bg-background text-foreground shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ui-base)_28%,transparent)]' : 'text-muted-foreground hover:text-foreground'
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
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/22 p-8 backdrop-blur-[0.125rem]" onMouseDown={onClose}>
      <div
        className={`w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} rounded-xl bg-popover text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,currentColor_3%,transparent),0_0.5rem_0.75rem_-0.375rem_rgb(0_0_0/0.35),0_1.25rem_1.75rem_-0.875rem_rgb(0_0_0/0.35)]`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between px-4 pt-3">
          <h2 className="min-w-0 truncate text-sm font-semibold text-foreground" title={title}>
            {title}
          </h2>
          <button onClick={onClose} className="-mr-2 flex size-6 shrink-0 items-center justify-center rounded-[4px] text-muted-foreground hover:bg-secondary hover:text-foreground">
            <X size={14} />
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
  confirmLabel = 'Continue',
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
              <Button onClick={() => setOpen(false)}>Cancel</Button>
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
      {done ? 'Copied' : 'Copy'}
    </Button>
  )
}

export const CommandPreview = ({ args }: { args: string[] }) => {
  const { info } = useApp()
  const text = formatCommand(args, info?.binary ? 'cloudflared' : 'cloudflared')
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5">
      <code className="selectable break-all font-mono text-xs text-ok">$ {text}</code>
      <CopyButton text={text} />
    </div>
  )
}

export const ResultView = ({ result }: { result: { code: number; stdout: string; stderr: string } | null }) => {
  if (!result) return null
  const output = [result.stdout.trim(), result.stderr.trim()].filter(Boolean).join('\n')
  return (
    <div className="rounded-lg border border-border">
      <div className="flex items-center justify-between px-3 pt-2 text-xs">
        <Badge tone={result.code === 0 ? 'ok' : 'error'}>exit {result.code}</Badge>
        <CopyButton text={output} />
      </div>
      <pre className="selectable max-h-96 overflow-auto whitespace-pre-wrap break-all p-3 font-mono text-xs text-secondary-foreground">{output || '(no output)'}</pre>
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
    <div ref={ref} className={`selectable ${height} overflow-auto rounded-lg border border-border px-2.5 py-1.5 font-mono text-[0.6875rem] leading-[1.5]`}>
      {lines.map((line, index) => (
        <div key={index} className={`whitespace-pre-wrap break-all ${levelTone(line)}`}>
          {line || ' '}
        </div>
      ))}
    </div>
  )
}

export const EmptyState = ({ children }: { children: ReactNode }) => <div className="grid min-h-24 place-items-center px-4 py-6 text-center text-xs text-muted-foreground">{children}</div>

export const Notice = ({ tone = 'warn', children }: { tone?: 'warn' | 'error' | 'info'; children: ReactNode }) => {
  const tones = {
    warn: 'bg-warn/12 text-warn',
    error: 'bg-destructive/12 text-destructive',
    info: 'bg-muted text-secondary-foreground'
  }
  return <div className={`rounded-lg px-3 py-2 text-xs ${tones[tone]}`}>{children}</div>
}

export const NeedLogin = () => {
  const { info, setPage } = useApp()
  if (!info || info.certExists) return null
  return (
    <div className="mb-4">
      <Notice>
        Not logged in to Cloudflare (cert.pem not found). Tunnel management commands need a login.{' '}
        <button className="underline" onClick={() => setPage('system')}>
          Open System to log in
        </button>
      </Notice>
    </div>
  )
}

export const TunnelSelect = ({ value, onChange, allowEmpty }: { value: string; onChange: (value: string) => void; allowEmpty?: boolean }) => {
  const { tunnels } = useApp()
  return (
    <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)}>
      {(allowEmpty || !value) && <option value="">{allowEmpty ? '(none)' : 'Select a tunnel...'}</option>}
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
      <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
        <span className="min-w-0">
          <span className="block text-[0.8125rem] font-medium text-foreground">{spec.label}</span>
          {spec.hint && <span className="mt-1 block text-xs text-muted-foreground">{spec.hint}</span>}
        </span>
        <input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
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
    control = <textarea rows={2} className={textareaClass} value={stringValue} placeholder={spec.placeholder} onChange={(event) => onChange(event.target.value)} />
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
  const wide = spec.kind === 'list'
  return <ListRow title={spec.label} description={spec.hint} wide={wide} action={control} below={wide ? <div className="mt-2">{control}</div> : undefined} />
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
    specs.forEach((spec) => map.set(spec.group ?? 'Options', [...(map.get(spec.group ?? 'Options') ?? []), spec]))
    return [...map.entries()]
  }, [specs])

  return (
    <div>
      {groups.map(([group, items], index) => {
        const active = items.filter((item) => (item.kind === 'bool' ? values[item.name] === true : Boolean(values[item.name]))).length
        return (
          <details key={group} open={index < openGroups} className="group mb-1">
            <summary className="flex h-8 items-center gap-2 text-[0.8125rem] font-medium text-foreground">
              <ChevronRight size={14} className="text-muted-foreground transition-transform group-open:rotate-90" />
              {group}
              {active > 0 && <Badge tone="brand">{active} set</Badge>}
            </summary>
            <div className="pl-6">
              {items.map((spec) => (
                <FieldInput key={spec.name} spec={spec} value={values[spec.name] ?? ''} onChange={(value) => onChange({ ...values, [spec.name]: value })} />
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
  if (rows.length === 0) return <EmptyState>No data</EmptyState>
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
