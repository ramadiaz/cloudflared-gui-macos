import { useEffect, useState } from 'react'
import { Play, Square, Trash2 } from 'lucide-react'
import { useApp } from '../lib/app'
import { formatCommand, formatDuration, splitArgs } from '../lib/format'
import { Badge, Button, Card, CopyButton, EmptyState, inputClass, LogView, PageHeader } from '../components/ui'

export const ProcessesPage = () => {
  const { procs, selectedProc, setSelectedProc, stopProc, removeProc, startProc } = useApp()
  const [filter, setFilter] = useState('')
  const [follow, setFollow] = useState(true)
  const [custom, setCustom] = useState('')
  const [, tick] = useState(0)
  const current = procs.find((entry) => entry.info.id === selectedProc) ?? procs[procs.length - 1]

  useEffect(() => {
    const timer = setInterval(() => tick((value) => value + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div>
      <PageHeader title="Proses" subtitle="Semua proses cloudflared yang dijalankan dari GUI ini" />
      <div className="mb-4 flex gap-2">
        <input
          className={`${inputClass} font-mono`}
          placeholder="Perintah bebas, mis: tunnel --url http://localhost:3000   (tanpa awalan 'cloudflared')"
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && custom.trim()) {
              startProc({ args: splitArgs(custom), label: custom.trim().slice(0, 40) }, false).then(() => setCustom(''))
            }
          }}
        />
        <Button
          variant="primary"
          disabled={!custom.trim()}
          onClick={() => startProc({ args: splitArgs(custom), label: custom.trim().slice(0, 40) }, false).then(() => setCustom(''))}
        >
          <Play size={13} /> Jalankan
        </Button>
      </div>
      {procs.length === 0 ? (
        <EmptyState>Belum ada proses. Jalankan tunnel dari halaman Tunnels atau Jalankan.</EmptyState>
      ) : (
        <div className="grid grid-cols-[300px_1fr] gap-4">
          <div className="space-y-2">
            {[...procs].reverse().map(({ info }) => (
              <button
                key={info.id}
                onClick={() => setSelectedProc(info.id)}
                className={`block w-full rounded-lg border p-3 text-left transition-colors ${
                  current?.info.id === info.id ? 'border-brand/60 bg-brand-soft' : 'border-zinc-800 bg-zinc-950 hover:bg-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="truncate font-medium text-zinc-100">{info.label}</span>
                  <Badge tone={info.running ? 'ok' : info.code === 0 ? 'neutral' : 'error'}>{info.running ? 'jalan' : `exit ${info.code}`}</Badge>
                </div>
                <div className="mt-1 truncate font-mono text-[11px] text-zinc-500">{formatCommand(info.args, info.command)}</div>
                <div className="mt-1 text-[11px] text-zinc-600">{info.running ? `berjalan ${formatDuration(info.startedAt)}` : 'selesai'}</div>
              </button>
            ))}
          </div>
          {current && (
            <Card
              title={current.info.label}
              actions={
                <>
                  <CopyButton text={formatCommand(current.info.args, current.info.command)} />
                  {current.info.running ? (
                    <Button small variant="danger" onClick={() => stopProc(current.info.id)}>
                      <Square size={12} /> Stop
                    </Button>
                  ) : (
                    <>
                      <Button small variant="primary" onClick={() => startProc({ args: current.info.args, label: current.info.label, command: current.info.command as 'cloudflared' | 'brew' })}>
                        <Play size={12} /> Jalankan lagi
                      </Button>
                      <Button small onClick={() => removeProc(current.info.id)}>
                        <Trash2 size={12} />
                      </Button>
                    </>
                  )}
                </>
              }
            >
              <div className="mb-3 flex items-center gap-3">
                <input className={inputClass} placeholder="Filter output..." value={filter} onChange={(event) => setFilter(event.target.value)} />
                <label className="flex items-center gap-2 whitespace-nowrap text-zinc-400">
                  <input type="checkbox" className="accent-orange-500" checked={follow} onChange={(event) => setFollow(event.target.checked)} />
                  Ikuti
                </label>
              </div>
              <LogView text={current.output || '(belum ada output)'} filter={filter} follow={follow} height="h-[520px]" />
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
