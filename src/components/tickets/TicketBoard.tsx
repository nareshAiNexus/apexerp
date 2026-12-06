/**
 * TicketBoard — Admin view
 *
 * - Toggle between Kanban (5 columns) and List (table) views
 * - Shows all tickets with employee name, email, avatar
 * - Admin can: change status, accept (→ open), reject (→ closed), add notes
 * - Search + priority filter
 */
import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  LayoutList, Kanban, Search, ChevronDown, X, AlertCircle,
  Clock, CheckCircle2, XCircle, Inbox, Plus
} from 'lucide-react'
import { useRouter } from '@tanstack/react-router'
import { dbQuery } from '../../lib/dbClient'
import type { TicketWithEmployee, TicketStatus, TicketPriority } from '../../lib/types'
import {
  STATUSES, STATUS_CFG, PRIORITY_CFG, CATEGORY_CFG,
  avatarBg, initials, timeAgo,
} from './ticketConfig'
import { createNotification } from '../../lib/notifications'

// ─── Queries ──────────────────────────────────────────────────────────────────

const fetchAllTickets = (): Promise<TicketWithEmployee[]> =>
  dbQuery(`
    SELECT t.*, e.first_name, e.last_name, e.email, e.avatar_url
    FROM support_tickets t
    JOIN employees e ON t.employee_id = e.id
    ORDER BY t.created_at DESC
  `)

// ─── Status Icon ──────────────────────────────────────────────────────────────

function StatusIcon({ status }: { status: TicketStatus }) {
  const props = { size: 13, strokeWidth: 2 }
  switch (status) {
    case 'new':      return <Inbox {...props} />
    case 'open':     return <Clock {...props} />
    case 'pending':  return <AlertCircle {...props} />
    case 'resolved': return <CheckCircle2 {...props} />
    case 'closed':   return <XCircle {...props} />
  }
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({ ticket }: { ticket: TicketWithEmployee }) {
  if (ticket.avatar_url) {
    return (
      <img
        src={ticket.avatar_url}
        alt={`${ticket.first_name} ${ticket.last_name}`}
        className="w-7 h-7 rounded-full object-cover shrink-0 border border-gray-200"
        title={`${ticket.first_name} ${ticket.last_name}`}
      />
    )
  }
  return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
      style={{ background: avatarBg(ticket.employee_id), color: '#1a1a1a' }}
      title={`${ticket.first_name} ${ticket.last_name}`}
    >
      {initials(ticket.first_name, ticket.last_name)}
    </div>
  )
}

// ─── Ticket Detail / Action Modal ─────────────────────────────────────────────

type DetailModalProps = {
  ticket: TicketWithEmployee
  onClose: () => void
  onUpdated: () => void
}

function DetailModal({ ticket, onClose, onUpdated }: DetailModalProps) {
  const [status, setStatus] = useState<TicketStatus>(ticket.status)
  const [notes, setNotes] = useState(ticket.admin_notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await dbQuery(
        `UPDATE support_tickets SET status = $1, admin_notes = $2 WHERE id = $3`,
        [status, notes || null, ticket.id]
      )
      // Notify employee if status changed
      if (status !== ticket.status) {
        const statusLabel = STATUS_CFG[status].label
        const msg = `Your ticket "${ticket.title.slice(0, 50)}" has been moved to ${statusLabel}.`
          + (notes ? ` Admin note: ${notes.slice(0, 80)}` : '')
        await createNotification(ticket.employee_id, 'ticket_update', msg, ticket.id)
      }
      onUpdated()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const pCfg = PRIORITY_CFG[ticket.priority]
  const catCfg = CATEGORY_CFG[ticket.category]
  const inp = 'w-full px-3 py-2 rounded-lg border text-sm'
  const inpS = { borderColor: 'var(--border)', background: 'var(--bg)', color: 'var(--text-primary)' }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay"
      style={{ background: 'rgba(0,0,0,0.4)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border modal-panel shadow-2xl"
        style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono" style={{ color: 'var(--text-tertiary)' }}>
                #{String(ticket.ticket_no).padStart(4, '0')}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                style={{ background: catCfg.bg, color: catCfg.text }}>{catCfg.label}</span>
            </div>
            <h2 className="text-sm font-semibold pr-6" style={{ color: 'var(--text-primary)' }}>
              {ticket.title}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)] shrink-0">
            <X size={15} style={{ color: 'var(--text-secondary)' }} />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && <div className="px-3 py-2 rounded-lg text-xs" style={{ background: '#fee2e2', color: '#991b1b' }}>{error}</div>}

          {/* Reporter */}
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--bg-subtle)' }}>
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: avatarBg(ticket.employee_id), color: '#1a1a1a' }}
            >
              {initials(ticket.first_name, ticket.last_name)}
            </div>
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                {ticket.first_name} {ticket.last_name}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{ticket.email}</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                {timeAgo(ticket.created_at)}
              </p>
              <p className="text-[10px] font-medium mt-0.5" style={{ color: pCfg.color }}>
                ● {pCfg.label}
              </p>
            </div>
          </div>

          {/* Description */}
          {ticket.description && (
            <div>
              <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Description</p>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                {ticket.description}
              </p>
            </div>
          )}

          {/* Status */}
          <div>
            <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Status</p>
            <div className="flex gap-1.5 flex-wrap">
              {STATUSES.map(s => {
                const c = STATUS_CFG[s]
                return (
                  <button
                    key={s}
                    onClick={() => setStatus(s)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all"
                    style={{
                      background: status === s ? c.bg : 'transparent',
                      color: status === s ? c.text : 'var(--text-tertiary)',
                      borderColor: status === s ? c.border : 'var(--border)',
                    }}
                  >
                    <StatusIcon status={s} />
                    {c.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Quick action buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => setStatus('open')}
              className="flex-1 py-2 rounded-lg text-xs font-medium transition-colors"
              style={{ background: '#d1fae5', color: '#065f46' }}
            >
              Accept (→ Open)
            </button>
            <button
              onClick={() => setStatus('closed')}
              className="flex-1 py-2 rounded-lg text-xs font-medium transition-colors"
              style={{ background: '#fee2e2', color: '#991b1b' }}
            >
              Reject (→ Closed)
            </button>
          </div>

          {/* Admin notes */}
          <div>
            <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Admin Notes (visible to employee)
            </p>
            <textarea
              className={inp}
              style={inpS}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add a note for the employee..."
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="flex-1 py-2 rounded-lg text-xs font-medium border"
            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="flex-1 py-2 rounded-lg text-xs font-medium text-white transition-opacity"
            style={{ background: 'var(--text-primary)' }}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Kanban Card ──────────────────────────────────────────────────────────────

function KanbanCard({ 
  ticket, 
  onClick, 
  isDragTargetBefore,
  isDragTargetAfter,
  onSetDropTarget
}: { 
  ticket: TicketWithEmployee; 
  onClick: () => void;
  isDragTargetBefore?: boolean;
  isDragTargetAfter?: boolean;
  onSetDropTarget?: (id: string, pos: 'before'|'after') => void;
}) {
  const pCfg = PRIORITY_CFG[ticket.priority]
  const catCfg = CATEGORY_CFG[ticket.category]
  return (
    <div 
      className="relative"
      data-type="card"
      onClick={onClick}
      draggable
      onDragStart={(e) => {
        e.stopPropagation()
        e.dataTransfer.setData('text/plain', ticket.id)
      }}
      onDragEnd={() => {
        if (onSetDropTarget) onSetDropTarget('', 'before') // clear
      }}
      onDragOver={(e) => {
        if (!onSetDropTarget) return
        e.preventDefault()
        e.stopPropagation()
        const rect = e.currentTarget.getBoundingClientRect()
        const midY = rect.top + rect.height / 2
        if (e.clientY < midY) {
          onSetDropTarget(ticket.id, 'before')
        } else {
          onSetDropTarget(ticket.id, 'after')
        }
      }}
      className="relative z-10 hover:z-20 origin-bottom-left"
    >
      {isDragTargetBefore && (
        <div className="absolute -top-1.5 left-0 right-0 h-1 bg-indigo-500 rounded-full z-30" />
      )}
      <div
        className="bg-white border border-gray-300 p-3 hover:border-gray-400 transition-colors cursor-pointer shadow-sm flex flex-col relative h-[120px] group active:cursor-grabbing"
      >
        <div className="flex gap-3">
          <div className="w-10 h-10 shrink-0 border border-gray-200 bg-gray-50 flex items-center justify-center">
            {ticket.avatar_url ? (
              <img src={ticket.avatar_url} className="w-full h-full object-cover" />
            ) : (
              <span className="text-sm font-bold text-gray-400">{initials(ticket.first_name, ticket.last_name)}</span>
            )}
          </div>
          
          <div className="flex-1 min-w-0">
             <h3 className="font-bold text-[13px] text-gray-900 truncate mb-0.5 leading-tight">
               {ticket.title}
             </h3>
             <div className="text-[11px] text-gray-600 truncate mb-1">
               {ticket.first_name} {ticket.last_name}
             </div>
             <div className="text-[10px] text-gray-400 font-mono">
               #{String(ticket.ticket_no).padStart(4, '0')}
             </div>
          </div>
        </div>

        {/* Bottom tags */}
        <div className="mt-auto pt-2 flex justify-between items-end">
           <div className="flex gap-1.5 flex-wrap">
              <span className="text-[10px] px-1.5 py-0.5 font-medium truncate" style={{ background: catCfg.bg, color: catCfg.text }}>
                {catCfg.label}
              </span>
              <span className="text-[10px] font-medium flex items-center gap-1" style={{ color: pCfg.color }}>
                <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: pCfg.dot }} />
                {pCfg.label}
              </span>
           </div>
           <span className="text-[10px] text-gray-400 whitespace-nowrap ml-2">
             {timeAgo(ticket.created_at)}
           </span>
        </div>
      </div>
      {isDragTargetAfter && (
        <div className="absolute -bottom-1.5 left-0 right-0 h-1 bg-indigo-500 rounded-full z-30" />
      )}
    </div>
  )
}

// ─── Kanban Column ────────────────────────────────────────────────────────────

function KanbanColumn({
  status, tickets, onCard, onDropTicket, onReorderColumn
}: { 
  status: string; 
  tickets: TicketWithEmployee[]; 
  onCard: (t: TicketWithEmployee) => void; 
  onDropTicket?: (id: string, status: TicketStatus, newPos: number) => void;
  onReorderColumn?: (draggedColId: string) => void;
}) {
  const cfg = STATUS_CFG[status as TicketStatus] || { label: status.replace(/_/g, ' '), bg: '#f3f4f6', text: '#374151', border: '#e5e7eb' }
  const [isDragOver, setIsDragOver] = useState(false)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [dropTargetPos, setDropTargetPos] = useState<'before' | 'after' | null>(null)
  
  const sortedTickets = [...tickets].sort((a, b) => (a.position || 0) - (b.position || 0))
  
  const completedCount = sortedTickets.filter(t => t.status === 'resolved' || t.status === 'closed').length
  const progress = sortedTickets.length > 0 ? (completedCount / sortedTickets.length) * 100 : 0

  return (
    <div 
      draggable
      onDragStart={(e) => {
        // Only drag column if we drag the column itself, not a child card
        if ((e.target as HTMLElement).getAttribute('draggable') === 'true' && (e.target as HTMLElement).dataset.type !== 'card') {
          e.dataTransfer.setData('ticket/column', status)
        }
      }}
      className={`flex flex-col flex-1 min-w-[240px] shrink-0 p-2 rounded-sm border-t-[3px] transition-all relative cursor-grab active:cursor-grabbing active:rotate-1 active:scale-[1.02]`}
      style={{ 
        borderTopColor: cfg.border,
        background: isDragOver ? 'var(--bg-hover)' : 'transparent',
        border: isDragOver ? `1px solid ${cfg.border}` : '1px solid transparent'
      }}
      onDragOver={(e) => {
        e.preventDefault()
        if (!isDragOver) setIsDragOver(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragOver(false)
        }
      }}
      onDrop={(e) => {
        e.stopPropagation()
        setIsDragOver(false)
        const colId = e.dataTransfer.getData('ticket/column')
        if (colId && colId !== status) {
          if (onReorderColumn) onReorderColumn(colId)
          return
        }

        e.preventDefault()
        const ticketId = e.dataTransfer.getData('text/plain')
        if (ticketId && onDropTicket) {
          let newPos = 0
          if (dropTargetId) {
            const targetIdx = sortedTickets.findIndex(t => t.id === dropTargetId)
            if (targetIdx !== -1) {
              const targetTicket = sortedTickets[targetIdx]
              if (dropTargetPos === 'before') {
                const prevTicket = sortedTickets[targetIdx - 1]
                newPos = prevTicket ? ((prevTicket.position || 0) + (targetTicket.position || 0)) / 2 : (targetTicket.position || 0) - 1000
              } else {
                const nextTicket = sortedTickets[targetIdx + 1]
                newPos = nextTicket ? ((nextTicket.position || 0) + (targetTicket.position || 0)) / 2 : (targetTicket.position || 0) + 1000
              }
            }
          } else {
            const lastTicket = sortedTickets[sortedTickets.length - 1]
            newPos = lastTicket ? (lastTicket.position || 0) + 1000 : 0
          }

          setDropTargetId(null)
          setDropTargetPos(null)
          onDropTicket(ticketId, status, newPos)
        }
      }}
    >
      {isDragOver && !dropTargetId && (
         <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-0">
           <span className="font-medium italic text-sm mt-10 opacity-60" style={{ color: cfg.text }}>Drop here</span>
         </div>
      )}

      {/* Column header */}
      <div 
        className="mb-3 relative z-10 cursor-grab active:cursor-grabbing"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('ticket/column', status)
        }}
        onDrop={(e) => {
          e.stopPropagation()
          const draggedColId = e.dataTransfer.getData('ticket/column')
          if (draggedColId && onReorderColumn) {
            onReorderColumn(draggedColId)
          }
        }}
      >
        <div className="flex items-center justify-between px-3 py-2.5 mb-2 rounded-xl"
          style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
          <div className="flex items-center gap-2">
            <span style={{ color: cfg.text }}><StatusIcon status={status} /></span>
            <span className="text-xs font-semibold" style={{ color: cfg.text }}>{cfg.label}</span>
          </div>
          <span
            className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
            style={{ background: cfg.border, color: cfg.text }}
          >
            {tickets.length}
          </span>
        </div>
        
        {/* Progress bar */}
        <div className="h-2 w-full rounded-full overflow-hidden flex mx-1" style={{ background: 'var(--bg-subtle)' }}>
          <div className="h-full bg-green-500 transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-2 min-h-[100px] flex-1 relative z-10 overflow-y-auto custom-scrollbar pr-1">
        {sortedTickets.length === 0 ? (
          <div className="py-6 text-center text-[11px] rounded-xl border border-dashed"
            style={{ borderColor: 'var(--border)', color: 'var(--text-tertiary)' }}>
            No tickets
          </div>
        ) : (
          sortedTickets.map(t => (
            <KanbanCard 
              key={t.id} 
              ticket={t} 
              onClick={() => onCard(t)} 
              isDragTargetBefore={dropTargetId === t.id && dropTargetPos === 'before'}
              isDragTargetAfter={dropTargetId === t.id && dropTargetPos === 'after'}
              onSetDropTarget={(id, pos) => {
                if (id === '') {
                  setDropTargetId(null)
                  setDropTargetPos(null)
                  return
                }
                setDropTargetId(id)
                setDropTargetPos(pos)
                setIsDragOver(true)
              }}
            />
          ))
        )}
      </div>
    </div>
  )
}

// ─── List Row ─────────────────────────────────────────────────────────────────

function ListRow({ ticket, onClick }: { ticket: TicketWithEmployee; onClick: () => void }) {
  const pCfg = PRIORITY_CFG[ticket.priority]
  const sCfg = STATUS_CFG[ticket.status]
  const catCfg = CATEGORY_CFG[ticket.category]

  return (
    <tr
      onClick={onClick}
      className="border-b cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
      style={{ borderColor: 'var(--border)' }}
    >
      <td className="px-4 py-3">
        <span className="text-[11px] font-mono" style={{ color: 'var(--text-tertiary)' }}>
          #{String(ticket.ticket_no).padStart(4, '0')}
        </span>
      </td>
      <td className="px-4 py-3 max-w-[260px]">
        <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
          {ticket.title}
        </p>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <Avatar ticket={ticket} />
          <div>
            <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {ticket.first_name} {ticket.last_name}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>{ticket.email}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="text-[10px] px-2 py-0.5 rounded-md font-medium"
          style={{ background: catCfg.bg, color: catCfg.text }}>{catCfg.label}</span>
      </td>
      <td className="px-4 py-3">
        <span className="text-[10px] font-medium flex items-center gap-1" style={{ color: pCfg.color }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: pCfg.dot }} />
          {pCfg.label}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className="text-[10px] px-2.5 py-1 rounded-full font-medium border flex items-center gap-1 w-fit"
          style={{ background: sCfg.bg, color: sCfg.text, borderColor: sCfg.border }}>
          <StatusIcon status={ticket.status} />
          {sCfg.label}
        </span>
      </td>
      <td className="px-4 py-3 text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
        {timeAgo(ticket.created_at)}
      </td>
    </tr>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function TicketBoard() {
  const qc = useQueryClient()
  const router = useRouter()
  const [view, setView] = useState<'kanban' | 'list'>('kanban')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('')
  const [selected, setSelected] = useState<TicketWithEmployee | null>(null)
  const [dragConfirm, setDragConfirm] = useState<{ id: string, newStatus: string, newPos?: number } | null>(null)
  const [columnOrder, setColumnOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('ticket-col-order')
      return saved ? JSON.parse(saved) : STATUSES
    } catch { return STATUSES }
  })

  useEffect(() => {
    localStorage.setItem('ticket-col-order', JSON.stringify(columnOrder))
  }, [columnOrder])

  const changeStatus = async (id: string | string[], status: TicketStatus, newPos?: number | number[]) => {
    if (Array.isArray(id) && Array.isArray(newPos)) {
      // Bulk update positions for same column reordering
      for (let i = 0; i < id.length; i++) {
        await dbQuery('UPDATE support_tickets SET status = $1, position = $2 WHERE id = $3', [status, newPos[i], id[i]])
      }
    } else if (typeof id === 'string' && typeof newPos === 'number') {
      await dbQuery('UPDATE support_tickets SET status = $1, position = $2 WHERE id = $3', [status, newPos, id])
    } else if (typeof id === 'string') {
      await dbQuery('UPDATE support_tickets SET status = $1 WHERE id = $2', [status, id])
    }
    // Notify employee of status change (basic version)
    if (typeof id === 'string') {
      const ticket = tickets.find(t => t.id === id)
      if (ticket && ticket.status !== status) {
        const msg = `Your ticket "${ticket.title.slice(0, 50)}" has been moved to ${STATUS_CFG[status].label}.`
        await createNotification(ticket.employee_id, 'ticket_update', msg, ticket.id)
      }
    }
    qc.invalidateQueries({ queryKey: ['admin-tickets'] })
  }

  const handleCardClick = (t: TicketWithEmployee) => {
    if (t.category === 'leave') {
      router.navigate({ to: '/leave' })
    } else {
      setSelected(t)
    }
  }

  const { data: tickets = [], isLoading } = useQuery<TicketWithEmployee[]>({
    queryKey: ['admin-tickets'],
    queryFn: fetchAllTickets,
    refetchInterval: 30000,
  })

  // Filter
  const filtered = tickets.filter(t => {
    const q = search.toLowerCase()
    const matchSearch = !q ||
      t.title.toLowerCase().includes(q) ||
      `${t.first_name} ${t.last_name}`.toLowerCase().includes(q) ||
      (t.email ?? '').toLowerCase().includes(q) ||
      String(t.ticket_no).includes(q)
    const matchPriority = !priorityFilter || t.priority === priorityFilter
    return matchSearch && matchPriority
  })

  const [showAddState, setShowAddState] = useState(false)
  const [newStateName, setNewStateName] = useState("")

  const submitAddState = () => {
    if (newStateName) {
      const id = newStateName.trim().toLowerCase().replace(/\s+/g, '_') as TicketStatus
      if (id && !columnOrder.includes(id)) {
        setColumnOrder(prev => [...prev, id])
      }
    }
    setShowAddState(false)
    setNewStateName("")
  }

  const handleAddState = () => {
    setShowAddState(true)
  }

  const getStatusCfg = (s: string) => {
    return STATUS_CFG[s as TicketStatus] || { label: s.replace(/_/g, ' '), bg: '#f3f4f6', text: '#374151', border: '#e5e7eb' }
  }

  const byStatus = columnOrder.reduce((acc, s) => {
    acc[s] = filtered.filter(t => t.status === s)
    return acc
  }, {} as Record<string, TicketWithEmployee[]>)

  return (
    <div className="fade-in h-[calc(100vh-100px)] flex flex-col">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-5 shrink-0">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>Support Tickets</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {tickets.length} total · {byStatus.new?.length || 0} new
          </p>
        </div>
        <button
          onClick={handleAddState}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-sm"
        >
          <Plus size={16} />
          Add state
        </button>
      </div>

      {/* ── Toolbar ── */}
      <div className="flex items-center gap-3 mb-5 flex-wrap shrink-0">
        {/* View toggle */}
        <div className="flex items-center gap-0.5 p-1 rounded-lg border" style={{ borderColor: 'var(--border)', background: 'var(--bg-subtle)' }}>
          {([['kanban', Kanban, 'Kanban'], ['list', LayoutList, 'List']] as const).map(([v, Icon, label]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all"
              style={{
                background: view === v ? 'var(--bg)' : 'transparent',
                color: view === v ? 'var(--text-primary)' : 'var(--text-tertiary)',
                boxShadow: view === v ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
          <input
            type="text"
            placeholder="Search tickets..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 rounded-lg border text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--bg)', color: 'var(--text-primary)' }}
          />
        </div>

        {/* Priority filter */}
        <div className="relative">
          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value as TicketPriority | '')}
            className="appearance-none pl-3 pr-8 py-2 rounded-lg border text-xs font-medium"
            style={{ borderColor: 'var(--border)', background: 'var(--bg)', color: 'var(--text-primary)' }}
          >
            <option value="">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-tertiary)' }} />
        </div>
      </div>

      {isLoading ? (
        <div className="py-20 text-center text-sm" style={{ color: 'var(--text-tertiary)' }}>Loading tickets...</div>
      ) : view === 'kanban' ? (
        /* ── Kanban ── */
        <div className="flex gap-4 overflow-x-auto pb-4 pr-24 w-full items-stretch flex-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {columnOrder.map(s => (
            <KanbanColumn 
              key={s} 
              status={s} 
              tickets={byStatus[s]} 
              onCard={handleCardClick} 
              onDropTicket={(id, status, newPos) => {
                const t = tickets.find(x => x.id === id)
                if (t && (t.status !== status || t.position !== newPos)) {
                  if (t.status !== status) {
                    setDragConfirm({ id, newStatus: status, newPos })
                  } else {
                    // Reordering within the SAME column
                    // To avoid collisions, we recalculate positions for all items in this column
                    const colTickets = tickets.filter(x => x.status === status).sort((a, b) => (a.position || 0) - (b.position || 0))
                    
                    // Remove the dragged ticket
                    const withoutDragged = colTickets.filter(x => x.id !== id)
                    
                    // Find where to insert it based on the newPos calculation
                    let insertIdx = withoutDragged.findIndex(x => (x.position || 0) > newPos)
                    if (insertIdx === -1) insertIdx = withoutDragged.length
                    
                    // Insert it
                    withoutDragged.splice(insertIdx, 0, t)
                    
                    // Assign new robust positions spaced by 1024
                    const ids = []
                    const poses = []
                    withoutDragged.forEach((ticket, i) => {
                      const computedPos = (i + 1) * 1024
                      if (ticket.position !== computedPos) {
                        ids.push(ticket.id)
                        poses.push(computedPos)
                      }
                    })
                    
                    if (ids.length > 0) {
                      // optimistic UI update would be good, but react-query will refetch anyway
                      changeStatus(ids, status, poses)
                    }
                  }
                }
              }}
              onReorderColumn={(draggedColId) => {
                if (draggedColId && draggedColId !== s) {
                  const currentOrder = [...columnOrder]
                  const oldIdx = currentOrder.indexOf(draggedColId as TicketStatus)
                  const newIdx = currentOrder.indexOf(s)
                  if (oldIdx !== -1 && newIdx !== -1) {
                    currentOrder.splice(oldIdx, 1)
                    currentOrder.splice(newIdx, 0, draggedColId as TicketStatus)
                    setColumnOrder(currentOrder)
                  }
                }
              }}
            />
          ))}
        </div>
      ) : (
        /* ── List ── */
        <div className="rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-subtle)' }}>
                {['#', 'Title', 'Employee', 'Category', 'Priority', 'Status', 'Age'].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--text-tertiary)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm" style={{ color: 'var(--text-tertiary)' }}>
                    No tickets found
                  </td>
                </tr>
              ) : (
                filtered.map(t => <ListRow key={t.id} ticket={t} onClick={() => handleCardClick(t)} />)
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add State modal */}
      {showAddState && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 fade-in">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-xl font-semibold mb-4 text-gray-900">Add New State</h2>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">State Name</label>
              <input
                type="text"
                autoFocus
                value={newStateName}
                onChange={e => setNewStateName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submitAddState()}
                placeholder="e.g. In Review"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => { setShowAddState(false); setNewStateName("") }}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={submitAddState}
                disabled={!newStateName.trim()}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
                style={{ background: 'var(--text-primary)' }}
              >
                Add State
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <DetailModal
          ticket={selected}
          onClose={() => setSelected(null)}
          onUpdated={() => {
            setSelected(null)
            qc.invalidateQueries({ queryKey: ['admin-tickets'] })
          }}
        />
      )}

      {dragConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Confirm Move</h3>
            <p className="text-sm text-gray-500 mb-6">
              Are you sure you want to move this ticket to <span className="font-semibold text-gray-800">{getStatusCfg(dragConfirm.newStatus).label}</span>?
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => setDragConfirm(null)}
                className="flex-1 py-2 rounded-lg text-sm font-medium border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  changeStatus(dragConfirm.id, dragConfirm.newStatus, dragConfirm.newPos)
                  setDragConfirm(null)
                }}
                className="flex-1 py-2 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                Confirm Move
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
