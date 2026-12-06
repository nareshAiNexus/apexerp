import { useState, useRef, useEffect } from 'react'
import { Calendar, Clock, Loader2, Plus, MoreHorizontal, Star, CheckCircle2, Circle } from 'lucide-react'
import { RadialAssignees } from './RadialAssignees'
import { AddTaskModal } from './AddTaskModal'
import { dbQuery } from '../lib/dbClient'

type Task = {
  id: string
  title: string
  description: string
  due_date: string
  due_time: string
  is_completed: boolean
  status: string
  assignees: string[]
  position?: number
  priority?: number   // 0 = none, 1 = low, 2 = medium, 3 = high
  color?: string      // hex color for the left ribbon
}

type EmployeeInfo = { id: string, first_name: string, last_name: string, avatar_url: string }

const CARD_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
  '#6b7280', '#000000',
]

const PRIORITY_LABELS = ['None', 'Low', 'Medium', 'High']
const PRIORITY_COLOR  = ['#9ca3af', '#22c55e', '#f59e0b', '#ef4444']

type KanbanBoardProps = {
  title: string
  subtitle: string
  tasks: Task[]
  employees: EmployeeInfo[]
  isLoading: boolean
  projectId?: string
  user: any
  onChangeStatus: (taskId: string | string[], newStatus: string, newPosition?: number | number[]) => void
  onRefresh: () => void
  addStateEnabled?: boolean
}

export function KanbanBoard({ title, subtitle, tasks, employees, isLoading, projectId, user, onChangeStatus, onRefresh, addStateEnabled = true }: KanbanBoardProps) {
  const [showAddModal, setShowAddModal] = useState(false)
  const [dragConfirm, setDragConfirm] = useState<{ id: string, newStatus: string, newPos?: number } | null>(null)
  const [dragOverCol, setDragOverCol] = useState<string | null>(null)
  
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [dropTargetPos, setDropTargetPos] = useState<'before' | 'after' | null>(null)

  const [newColumns, setNewColumns] = useState<string[]>([])
  const [columnOrder, setColumnOrder] = useState<string[]>([])

  // All hooks MUST be declared before any early returns (Rules of Hooks)
  const [showAddState, setShowAddState] = useState(false)
  const [newStateName, setNewStateName] = useState("")

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-400 h-full">
        <Loader2 className="animate-spin mr-2" size={20} />
        Loading tasks...
      </div>
    )
  }

  const allTasks = tasks || []

  const normalizedTasks = allTasks.map(t => ({
    ...t,
    status: t.status ? t.status : (t.is_completed ? 'done' : 'todo'),
    assignees: t.assignees || [],
    position: t.position || 0
  }))

  const defaultColumns = [
    { id: 'todo', label: 'To Do', bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' },
    { id: 'in_progress', label: 'In Progress', bg: '#fff7ed', text: '#ea580c', border: '#fed7aa' },
    { id: 'review', label: 'Need Review', bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
    { id: 'done', label: 'Done', bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' }
  ]

  const customColumnIds = Array.from(new Set(normalizedTasks.map(t => t.status).filter(s => !defaultColumns.find(c => c.id === s))))
  const allCustomIds = Array.from(new Set([...customColumnIds, ...newColumns]))

  let columns = [
    ...defaultColumns,
    ...allCustomIds.map(id => ({
      id,
      label: id.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      bg: '#f3f4f6',
      text: '#374151',
      border: '#e5e7eb'
    }))
  ]

  if (columnOrder.length > 0) {
    columns = [...columns].sort((a, b) => {
      const idxA = columnOrder.indexOf(a.id)
      const idxB = columnOrder.indexOf(b.id)
      if (idxA === -1 && idxB === -1) return 0
      if (idxA === -1) return 1
      if (idxB === -1) return -1
      return idxA - idxB
    })
  }

  const submitAddState = () => {
    if (newStateName) {
      const id = newStateName.trim().toLowerCase().replace(/\s+/g, '_')
      if (id && !columns.find(c => c.id === id)) {
        setNewColumns(prev => [...prev, id])
        setColumnOrder(prev => [...(prev.length ? prev : columns.map(c => c.id)), id])
      }
    }
    setShowAddState(false)
    setNewStateName("")
  }

  const handleAddState = () => {
    setShowAddState(true)
  }

  return (
    <div className="fade-in max-w-[1400px] mx-auto h-[calc(100vh-100px)] flex flex-col pt-6 pb-2 px-6">
      <div className="mb-6 flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
          <p className="text-sm mt-1 text-gray-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          {addStateEnabled && (
            <button
              onClick={handleAddState}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-sm"
            >
              <Plus size={16} />
              Add state
            </button>
          )}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors shadow-sm"
            style={{ background: 'var(--text-primary)' }}
          >
            <Plus size={16} />
            Add new task
          </button>
        </div>
      </div>

      {allTasks.length === 0 ? (
        <div className="flex-1 border-2 border-dashed rounded-xl border-gray-200 bg-gray-50 flex flex-col items-center justify-center">
          <p className="text-sm text-gray-500 mb-4">You're all caught up! No pending tasks.</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-sm"
          >
            Add your first task
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto flex gap-6 pb-4 pr-24 h-full items-stretch [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {columns.map(col => {
            const colTasks = normalizedTasks.filter(t => t.status === col.id).sort((a, b) => (a.position || 0) - (b.position || 0))
            const isDragOver = dragOverCol === col.id
            const completedCount = colTasks.filter(t => t.is_completed || t.status === 'done').length
            const progress = colTasks.length > 0 ? (completedCount / colTasks.length) * 100 : 0

            return (
              <div 
                key={col.id} 
                draggable
                onDragStart={(e) => {
                  // Only drag column if we drag the column itself, not a child card
                  if ((e.target as HTMLElement).getAttribute('draggable') === 'true' && (e.target as HTMLElement).dataset.type !== 'card') {
                    e.dataTransfer.setData('kanban/column', col.id)
                    const el = e.currentTarget as HTMLElement
                    // Optional: tilt effect for drag image (requires creating a clone, browser default is usually fine if the element tilts on active)
                  }
                }}
                onDrop={(e) => {
                  e.stopPropagation()
                  const colId = e.dataTransfer.getData('kanban/column')
                  if (colId && colId !== col.id) {
                    const currentOrder = columnOrder.length ? columnOrder : columns.map(c => c.id)
                    const oldIdx = currentOrder.indexOf(colId)
                    const newIdx = currentOrder.indexOf(col.id)
                    if (oldIdx !== -1 && newIdx !== -1) {
                      const updated = [...currentOrder]
                      updated.splice(oldIdx, 1)
                      updated.splice(newIdx, 0, colId)
                      setColumnOrder(updated)
                    }
                    return
                  }
                  
                  // Task drop logic...
                  e.preventDefault()
                  setDragOverCol(null)
                  
                  const taskId = e.dataTransfer.getData('text/plain')
                  if (!taskId) return

                  let newPos = 0
                  if (dropTargetId) {
                    const targetIdx = colTasks.findIndex(t => t.id === dropTargetId)
                    if (targetIdx !== -1) {
                      const targetTask = colTasks[targetIdx]
                      if (dropTargetPos === 'before') {
                        const prevTask = colTasks[targetIdx - 1]
                        newPos = prevTask ? ((prevTask.position || 0) + (targetTask.position || 0)) / 2 : (targetTask.position || 0) - 1000
                      } else {
                        const nextTask = colTasks[targetIdx + 1]
                        newPos = nextTask ? ((nextTask.position || 0) + (targetTask.position || 0)) / 2 : (targetTask.position || 0) + 1000
                      }
                    }
                  } else {
                    const lastTask = colTasks[colTasks.length - 1]
                    newPos = lastTask ? (lastTask.position || 0) + 1000 : 0
                  }

                  setDropTargetId(null)
                  setDropTargetPos(null)

                  const task = allTasks.find(t => t.id === taskId)
                  if (task && (task.status !== col.id || task.position !== newPos)) {
                    if (task.status !== col.id) {
                      setDragConfirm({ id: taskId, newStatus: col.id, newPos })
                    } else {
                      const withoutDragged = colTasks.filter(x => x.id !== taskId)
                      let insertIdx = withoutDragged.findIndex(x => (x.position || 0) > newPos)
                      if (insertIdx === -1) insertIdx = withoutDragged.length
                      withoutDragged.splice(insertIdx, 0, task)
                      
                      const ids: string[] = []
                      const poses: number[] = []
                      withoutDragged.forEach((t, i) => {
                        const computedPos = (i + 1) * 1024
                        if (t.position !== computedPos) {
                          ids.push(t.id)
                          poses.push(computedPos)
                        }
                      })
                      
                      if (ids.length > 0) {
                        onChangeStatus(ids, col.id, poses)
                      }
                    }
                  }
                }}
                className="flex-shrink-0 w-80 flex flex-col rounded-sm p-2 border-t-[3px] transition-all relative cursor-grab active:cursor-grabbing active:rotate-1 active:scale-[1.02]"
                style={{
                  borderTopColor: col.border,
                  background: isDragOver ? '#f0f4ff' : 'transparent',
                  border: isDragOver ? `1px solid ${col.border}` : '1px solid transparent'
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragOverCol !== col.id) setDragOverCol(col.id)
                }}
                onDragLeave={(e) => {
                  e.preventDefault()
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverCol(null)
                  }
                }}
              >
                {isDragOver && !dropTargetId && (
                   <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-0">
                     <span className="text-indigo-400 font-medium italic text-sm mt-10">Drop here</span>
                   </div>
                )}
                
                <div className="mb-3 relative z-10">
                  <div className="flex items-center justify-between px-3 py-2.5 mb-2 rounded-xl"
                    style={{ background: col.bg, border: `1px solid ${col.border}` }}>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ background: col.border }} />
                      <h3 className="font-semibold text-sm" style={{ color: col.text }}>{col.label}</h3>
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{ background: col.border, color: col.text }}>
                      {colTasks.length}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden flex">
                    <div className="h-full bg-green-500 transition-all duration-300" style={{ width: `${progress}%` }} />
                  </div>
                </div>

                <div className="flex flex-col gap-3 overflow-y-auto flex-1 pr-1 relative z-10 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  {colTasks.map(task => (
                    <div
                      key={task.id}
                      draggable
                      data-type="card"
                      onDragStart={(e) => {
                        e.stopPropagation()
                        e.dataTransfer.setData('text/plain', task.id)
                      }}
                      onDragEnd={() => {
                        setDragOverCol(null)
                        setDropTargetId(null)
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setDragOverCol(col.id)
                        const rect = e.currentTarget.getBoundingClientRect()
                        const midY = rect.top + rect.height / 2
                        if (e.clientY < midY) {
                          setDropTargetId(task.id)
                          setDropTargetPos('before')
                        } else {
                          setDropTargetId(task.id)
                          setDropTargetPos('after')
                        }
                      }}
                      className="relative z-10 hover:z-20 origin-bottom-left"
                    >
                      {dropTargetId === task.id && dropTargetPos === 'before' && (
                        <div className="absolute -top-1.5 left-0 right-0 h-1 bg-indigo-500 rounded-full z-30" />
                      )}

                      <TaskCard
                        task={task}
                        col={col}
                        columns={columns}
                        employees={employees}
                        onChangeStatus={onChangeStatus}
                        onRefresh={onRefresh}
                      />

                      {dropTargetId === task.id && dropTargetPos === 'after' && (
                        <div className="absolute -bottom-1.5 left-0 right-0 h-1 bg-indigo-500 rounded-full z-30" />
                      )}
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <div className="text-center py-6 border border-dashed rounded-xl border-gray-200">
                      <p className="text-xs text-gray-400">No tasks</p>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
          
          {addStateEnabled && (
            <div className="flex-shrink-0 w-80 h-12 flex flex-col rounded-2xl border border-dashed border-gray-300 bg-gray-50/30 opacity-50 hover:opacity-100 transition-all">
              <button 
                onClick={handleAddState}
                className="flex items-center justify-center gap-2 h-full rounded-xl border-none text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors w-full"
              >
                <Plus size={16} />
                <span className="text-sm font-semibold">Add State</span>
              </button>
            </div>
          )}
        </div>
      )}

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

      {showAddModal && (
        <AddTaskModal
          employee={user!}
          projectId={projectId}
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            setShowAddModal(false)
            onRefresh()
          }}
        />
      )}

      {dragConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Confirm Move</h3>
            <p className="text-sm text-gray-500 mb-6">
              Are you sure you want to move this task to <span className="font-semibold text-gray-800">{columns.find(c => c.id === dragConfirm.newStatus)?.label}</span>?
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
                  onChangeStatus(dragConfirm.id, dragConfirm.newStatus, dragConfirm.newPos)
                  setDragConfirm(null)
                }}
                className="flex-1 py-2 rounded-lg text-sm font-medium text-white transition-colors"
                style={{ background: 'var(--text-primary)' }}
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

// ─── TaskCard ─────────────────────────────────────────────────────────────────

type Col = { id: string; label: string; bg: string; text: string; border: string }

function TaskCard({
  task, col, columns, employees, onChangeStatus, onRefresh
}: {
  task: Task
  col: Col
  columns: Col[]
  employees: EmployeeInfo[]
  onChangeStatus: (id: string | string[], status: string, pos?: number | number[]) => void
  onRefresh: () => void
}) {
  const [hoverStar, setHoverStar] = useState<number | null>(null)
  const [showMenu, setShowMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const [localCompleted, setLocalCompleted] = useState(task.is_completed)
  const [localPriority, setLocalPriority] = useState(task.priority ?? 0)
  const [localColor, setLocalColor] = useState(task.color ?? '')

  // close menu on outside click
  useEffect(() => {
    if (!showMenu) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showMenu])

  const updateField = async (field: string, value: unknown) => {
    await dbQuery(`UPDATE tasks SET ${field} = $1 WHERE id = $2`, [value, task.id])
    onRefresh()
  }

  const toggleComplete = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const next = !localCompleted
    setLocalCompleted(next)
    await dbQuery(
      'UPDATE tasks SET is_completed = $1, status = $2 WHERE id = $3',
      [next, next ? 'done' : task.status, task.id]
    )
    onRefresh()
  }

  const setPriority = async (e: React.MouseEvent, p: number) => {
    e.stopPropagation()
    const next = localPriority === p ? 0 : p
    setLocalPriority(next)
    await updateField('priority', next)
  }

  const setColor = async (e: React.MouseEvent, hex: string) => {
    e.stopPropagation()
    const next = localColor === hex ? '' : hex
    setLocalColor(next)
    await updateField('color', next)
    setShowMenu(false)
  }

  const activeStar = hoverStar !== null ? hoverStar : localPriority

  return (
    <div
      className="bg-white border border-gray-300 hover:border-gray-400 transition-colors shadow-sm flex relative min-h-[130px] group cursor-grab active:cursor-grabbing w-full overflow-hidden"
      style={{ opacity: localCompleted ? 0.6 : 1 }}
    >
      {/* Left color ribbon */}
      <div
        className="w-1.5 shrink-0 transition-colors"
        style={{ background: localColor || 'transparent' }}
      />

      {/* Card body */}
      <div className="flex-1 flex flex-col p-3 min-w-0">
        {/* Top row: title + menu */}
        <div className="flex justify-between items-start mb-1.5">
          <h4 className={`font-bold text-[13px] leading-tight pr-1 ${localCompleted ? 'line-through text-gray-400' : 'text-gray-900'}`}>
            {task.title}
          </h4>

          {/* ⋯ menu */}
          <div className="relative shrink-0" ref={menuRef}>
            <button
              onMouseDown={(e) => { e.stopPropagation(); setShowMenu(v => !v) }}
              className="text-gray-400 hover:text-gray-600 transition-colors p-0.5"
            >
              <MoreHorizontal size={14} />
            </button>

            {showMenu && (
              <div className="absolute right-0 top-6 z-50 bg-white border border-gray-200 shadow-xl rounded-lg p-3 min-w-[160px]">
                {/* Status change */}
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Move to</p>
                <div className="flex flex-col gap-1 mb-3">
                  {columns.map(c => (
                    <button
                      key={c.id}
                      onMouseDown={(e) => { e.stopPropagation(); onChangeStatus(task.id, c.id); setShowMenu(false) }}
                      className="text-left text-[11px] px-2 py-1 rounded hover:bg-gray-50 font-medium transition-colors"
                      style={{ color: c.text, background: task.status === c.id ? c.bg : 'transparent' }}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Color picker */}
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Card color</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {CARD_COLORS.map(hex => (
                    <button
                      key={hex}
                      onMouseDown={(e) => setColor(e, hex)}
                      title={hex}
                      className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-110"
                      style={{
                        background: hex,
                        borderColor: localColor === hex ? '#374151' : 'transparent'
                      }}
                    />
                  ))}
                  {localColor && (
                    <button
                      onMouseDown={(e) => { e.stopPropagation(); setLocalColor(''); updateField('color', null); setShowMenu(false) }}
                      className="col-span-5 mt-1 text-[10px] text-gray-500 hover:text-red-500 text-left transition-colors"
                    >
                      Remove color
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Description */}
        {task.description && (
          <p className="text-[11px] text-gray-500 mb-2 line-clamp-2">{task.description}</p>
        )}

        {/* Status badge */}
        <span className="text-[9px] font-bold px-1.5 py-0.5 w-fit uppercase tracking-wider rounded mb-2"
          style={{ background: col.bg, color: col.text }}>
          {col.label}
        </span>

        {/* Bottom row */}
        <div className="mt-auto flex items-center justify-between">
          {/* Stars (priority) */}
          <div className="flex items-center gap-0.5" onMouseLeave={() => setHoverStar(null)}>
            {[1, 2, 3].map(n => (
              <button
                key={n}
                onMouseDown={(e) => setPriority(e, n)}
                onMouseEnter={() => setHoverStar(n)}
                title={`Priority: ${PRIORITY_LABELS[n]}`}
                className="transition-transform hover:scale-125 active:scale-95"
              >
                <Star
                  size={13}
                  fill={activeStar >= n ? PRIORITY_COLOR[localPriority] : 'none'}
                  stroke={activeStar >= n ? PRIORITY_COLOR[localPriority] : '#d1d5db'}
                  strokeWidth={1.5}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {/* Due date */}
            {task.due_date && (
              <span className="flex items-center gap-1 text-[10px] text-gray-400 font-medium">
                <Calendar size={10} />
                {new Date(task.due_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
              </span>
            )}

            {/* Assignees */}
            <RadialAssignees assignees={task.assignees} employees={employees} />

            {/* Complete tick */}
            <button
              onMouseDown={toggleComplete}
              title={localCompleted ? 'Mark incomplete' : 'Mark complete'}
              className="transition-all hover:scale-110"
            >
              {localCompleted
                ? <CheckCircle2 size={16} className="text-green-500" />
                : <Circle size={16} className="text-gray-300 hover:text-green-400 transition-colors" />
              }
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
