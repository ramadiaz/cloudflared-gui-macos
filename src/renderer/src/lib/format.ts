export const formatTime = (iso?: string | number) => {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()) || date.getFullYear() < 2000) return '-'
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}

export const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export const formatDuration = (from: number, to = Date.now()) => {
  const seconds = Math.max(0, Math.floor((to - from) / 1000))
  if (seconds < 60) return `${seconds} dtk`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60} dtk`
  return `${Math.floor(seconds / 3600)}j ${Math.floor((seconds % 3600) / 60)}m`
}

export const quoteArg = (arg: string) => (/^[\w@%+=:,./-]+$/.test(arg) ? arg : `'${arg.replace(/'/g, `'\\''`)}'`)

export const formatCommand = (args: string[], binary = 'cloudflared') => [binary, ...args.map(quoteArg)].join(' ')

export const splitArgs = (text: string) => {
  const result: string[] = []
  const pattern = /"((?:\\.|[^"\\])*)"|'([^']*)'|(\S+)/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text))) result.push(match[1]?.replace(/\\(.)/g, '$1') ?? match[2] ?? match[3])
  return result
}

export const cleanLog = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/ WRN Your version .* is outdated/.test(line) && !/"message":"Your version .* is outdated/.test(line))
    .join('\n')
    .trim()

export const mask = (value: string) => (value.length <= 8 ? '••••••••' : `${value.slice(0, 4)}${'•'.repeat(12)}${value.slice(-4)}`)
