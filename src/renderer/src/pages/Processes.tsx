import { useEffect, useState } from 'react'
import { IconPlayerPlay as Play, IconSquare as Square, IconTrash as Trash2 } from '@tabler/icons-react'
import { useApp } from '../lib/app'
import { formatCommand, formatDuration, splitArgs } from '../lib/format'
import { Badge, Button, Card, CopyButton, EmptyState, inputClass, LogView, PageHeader, Banner } from '../components/ui'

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
      <Banner art="phases" title="Processes" description="Processes started from this app, with live output." tint="#55a583" />
      <PageHeader  />
      <div className="mb-4 flex gap-2">
        <input
          className={`${inputClass} font-mono`}
          placeholder="Free-form command, e.g. tunnel --url http://localhost:3000 (without the 'cloudflared' prefix)"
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
          <Play size={13} /> Run
        </Button>
      </div>
      {procs.length === 0 ? (
        <EmptyState>No processes yet. Run a tunnel from the Tunnels or Run page.</EmptyState>
      ) : (
        <div className="grid grid-cols-[300px_1fr] gap-4">
          <div className="space-y-2">
            {[...procs].reverse().map(({ info }) => (
              <button
                key={info.id}
                onClick={() => setSelectedProc(info.id)}
                className={`block w-full rounded-md p-3 text-left transition-colors ${
                  current?.info.id === info.id ? 'bg-secondary' : 'bg-card hover:bg-muted'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="truncate font-medium text-foreground">{info.label}</span>
                  <Badge tone={info.running ? 'ok' : info.code === 0 ? 'neutral' : 'error'}>{info.running ? 'jalan' : `exit ${info.code}`}</Badge>
                </div>
                <div className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{formatCommand(info.args, info.command)}</div>
                <div className="mt-1 text-[11px] text-dim">{info.running ? `running ${formatDuration(info.startedAt)}` : 'finished'}</div>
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
                        <Play size={12} /> Run again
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
                <label className="flex cursor-pointer flex-row-reverse items-center justify-between gap-4 py-2 text-[0.8125rem] text-foreground">
                  <input type="checkbox"  checked={follow} onChange={(event) => setFollow(event.target.checked)} />
                  Follow
                </label>
              </div>
              <LogView text={current.output || '(no output yet)'} filter={filter} follow={follow} height="h-[520px]" />
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
