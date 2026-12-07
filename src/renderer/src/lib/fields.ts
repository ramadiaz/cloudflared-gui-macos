export type FieldKind = 'bool' | 'text' | 'number' | 'select' | 'list' | 'secret' | 'textarea' | 'tunnel' | 'vnet' | 'path'

export interface FieldSpec {
  name: string
  label: string
  kind: FieldKind
  group?: string
  options?: string[]
  placeholder?: string
  hint?: string
  eq?: boolean
  required?: boolean
  flag?: boolean
}

export type FieldValues = Record<string, string | boolean>

const make = (kind: FieldKind, name: string, label: string, group: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({
  name,
  label,
  kind,
  group,
  flag: true,
  ...extra
})

export const text = (name: string, label: string, group: string, extra?: Partial<FieldSpec>) => make('text', name, label, group, extra)
export const bool = (name: string, label: string, group: string, extra?: Partial<FieldSpec>) => make('bool', name, label, group, extra)
export const select = (name: string, label: string, group: string, options: string[], extra?: Partial<FieldSpec>) =>
  make('select', name, label, group, { options, ...extra })
export const list = (name: string, label: string, group: string, extra?: Partial<FieldSpec>) => make('list', name, label, group, extra)
export const secret = (name: string, label: string, group: string, extra?: Partial<FieldSpec>) => make('secret', name, label, group, extra)
export const path = (name: string, label: string, group: string, extra?: Partial<FieldSpec>) => make('path', name, label, group, extra)
export const tri = (name: string, label: string, group: string, extra?: Partial<FieldSpec>) =>
  make('select', name, label, group, { options: ['', 'true', 'false'], eq: true, ...extra })

export const buildFlags = (specs: FieldSpec[], values: FieldValues) =>
  specs.flatMap((spec) => {
    if (spec.flag === false) return []
    const value = values[spec.name]
    const flag = `--${spec.name}`
    if (spec.kind === 'bool') return value === true ? [flag] : []
    const content = typeof value === 'string' ? value.trim() : ''
    if (!content) return []
    if (spec.kind === 'list') {
      return content
        .split(/[\n,]+/)
        .map((item) => item.trim())
        .filter(Boolean)
        .flatMap((item) => (spec.eq ? [`${flag}=${item}`] : [flag, item]))
    }
    return spec.eq ? [`${flag}=${content}`] : [flag, content]
  })

export const missingRequired = (specs: FieldSpec[], values: FieldValues) =>
  specs.filter((spec) => spec.required && !(typeof values[spec.name] === 'string' ? (values[spec.name] as string).trim() : values[spec.name]))

export const emptyValues = (specs: FieldSpec[]): FieldValues =>
  Object.fromEntries(specs.map((spec) => [spec.name, spec.kind === 'bool' ? false : '']))

export const originFlags: FieldSpec[] = [
  text('url', 'URL origin', 'Origin', { placeholder: 'http://localhost:8080' }),
  bool('hello-world', 'Hello World server', 'Origin'),
  path('unix-socket', 'Unix socket', 'Origin'),
  bool('socks5', 'SOCKS5 proxy', 'Origin'),
  tri('disable-path-normalization', 'Disable path normalization', 'Origin'),
  text('proxy-connect-timeout', 'Connect timeout', 'Origin', { placeholder: '30s' }),
  text('proxy-tls-timeout', 'TLS handshake timeout', 'Origin', { placeholder: '10s' }),
  text('proxy-tcp-keepalive', 'TCP keepalive', 'Origin', { placeholder: '30s' }),
  bool('proxy-no-happy-eyeballs', 'Disable happy eyeballs', 'Origin'),
  text('proxy-keepalive-connections', 'Keepalive connections', 'Origin', { placeholder: '100' }),
  text('proxy-keepalive-timeout', 'Keepalive timeout', 'Origin', { placeholder: '90s' }),
  text('http-host-header', 'HTTP Host header', 'Origin'),
  text('origin-server-name', 'Origin server name (SNI)', 'Origin'),
  path('origin-ca-pool', 'Origin CA pool', 'Origin'),
  bool('no-tls-verify', 'Skip origin TLS verification', 'Origin'),
  bool('no-chunked-encoding', 'Disable chunked encoding', 'Origin'),
  bool('http2-origin', 'HTTP/2 to origin', 'Origin'),
  bool('bastion', 'Bastion mode (jump host)', 'Origin'),
  text('proxy-address', 'Proxy listen address', 'Origin', { placeholder: '127.0.0.1' }),
  text('proxy-port', 'Proxy listen port', 'Origin', { placeholder: '0' })
]

export const tunnelFlags: FieldSpec[] = [
  path('config', 'Config file', 'General', { hint: 'Default ~/.cloudflared/config.yml' }),
  path('origincert', 'Origin cert (cert.pem)', 'General'),
  select('protocol', 'Edge protocol', 'Connection', ['', 'auto', 'quic', 'http2']),
  select('region', 'Region edge', 'Connection', ['', 'us']),
  select('edge-ip-version', 'Edge IP version', 'Connection', ['', 'auto', '4', '6']),
  text('edge-bind-address', 'Edge bind address', 'Connection'),
  text('label', 'Connector label', 'Connection'),
  text('retries', 'Max retries', 'Connection', { placeholder: '5' }),
  text('grace-period', 'Grace period', 'Connection', { placeholder: '30s' }),
  text('compression-quality', 'Compression quality (beta)', 'Connection', { placeholder: '0' }),
  bool('post-quantum', 'Post-quantum (experimental)', 'Connection'),
  text('metrics', 'Metrics address', 'Monitoring', { placeholder: '127.0.0.1:20241' }),
  text('metrics-update-freq', 'Metrics update freq', 'Monitoring', { placeholder: '5s' }),
  tri('management-diagnostics', 'Management diagnostics', 'Monitoring'),
  select('loglevel', 'Log level', 'Logging', ['', 'debug', 'info', 'warn', 'error', 'fatal']),
  select('output', 'Format log', 'Logging', ['', 'default', 'json']),
  path('logfile', 'Log file', 'Logging'),
  path('log-directory', 'Log directory', 'Logging'),
  path('trace-output', 'Trace output', 'Logging'),
  path('pidfile', 'PID file', 'Logging'),
  bool('no-autoupdate', 'Disable autoupdate', 'Update'),
  text('autoupdate-freq', 'Autoupdate frequency', 'Update', { placeholder: '24h' }),
  bool('no-prechecks', 'Skip connectivity pre-checks', 'Update')
]

export const runFlags: FieldSpec[] = [
  path('credentials-file', 'Credentials file', 'Credentials'),
  secret('token', 'Tunnel token', 'Credentials'),
  path('token-file', 'Token file', 'Credentials'),
  list('features', 'Features (-F)', 'Advanced', { hint: 'One per line' }),
  text('max-active-flows', 'Max active flows', 'Advanced'),
  list('dns-resolver-addrs', 'DNS resolver addrs', 'Advanced', { hint: 'host:port, one per line' }),
  text('icmpv4-src', 'ICMPv4 source', 'Advanced'),
  text('icmpv6-src', 'ICMPv6 source', 'Advanced'),
  ...originFlags
]
