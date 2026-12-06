import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, useRef, useEffect } from 'react'
import { dbQuery } from '../../lib/dbClient'
import { Calendar as CalendarIcon, Check } from 'lucide-react'

export const Route = createFileRoute('/projects/new')({
  component: NewProjectPage,
})

function NewProjectPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [form, setForm] = useState({
    name: '',
    customer: '',
    manager_id: '',
    start_date: '',
    end_date: '',
    description: '',
    members: [] as string[],
    tags: [] as string[]
  })
  
  const [managerSearch, setManagerSearch] = useState('')
  const [showManagerDrop, setShowManagerDrop] = useState(false)
  const [showMembersDrop, setShowMembersDrop] = useState(false)
  const [tagInput, setTagInput] = useState('')

  const managerRef = useRef<HTMLDivElement>(null)
  const membersRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (managerRef.current && !managerRef.current.contains(event.target as Node)) {
        setShowManagerDrop(false)
      }
      if (membersRef.current && !membersRef.current.contains(event.target as Node)) {
        setShowMembersDrop(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-list'],
    queryFn: async () => {
      const rows = await dbQuery('SELECT id, first_name, last_name, avatar_url FROM employees ORDER BY first_name ASC')
      return rows
    }
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await dbQuery(
        `INSERT INTO projects (name, customer, start_date, end_date, status, manager_id, members, tags)
         VALUES ($1, $2, $3, $4, 'draft', $5, $6, $7) RETURNING id`,
        [
          form.name,
          form.customer || null,
          form.start_date || null,
          form.end_date || null,
          form.manager_id || null,
          form.members || [],
          form.tags || []
        ]
      )
      
      const newId = res[0].id
      return newId
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ['projects-list'] })
      navigate({ to: '/projects/$projectId', params: { projectId: id }, replace: true })
    }
  })

  const filteredManagers = employees.filter((e: any) => 
    `${e.first_name} ${e.last_name}`.toLowerCase().includes(managerSearch.toLowerCase())
  )

  const selectedManager = employees.find((e: any) => e.id === form.manager_id)

  const getInitials = (f: string, l: string) => `${f?.[0] || ''}${l?.[0] || ''}`.toUpperCase()

  return (
    <div className="flex flex-col h-full bg-gray-50 overflow-hidden">
      {/* Top Control Bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200 bg-white shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || !form.name.trim()}
            className="px-4 py-1.5 text-white font-medium rounded transition-colors bg-[#714B67] hover:bg-[#5a3c52] disabled:opacity-50"
          >
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </button>
          <button
            onClick={() => navigate({ to: '/projects' })}
            className="px-4 py-1.5 border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-medium rounded transition-colors"
          >
            Discard
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 flex justify-center items-start">
        <div className="w-full max-w-4xl bg-white border border-gray-200 shadow-sm p-10">
          
          <div className="mb-10">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Project Name</label>
            <input
              type="text"
              placeholder="e.g. Acme Website Redesign"
              className="w-full text-3xl font-semibold text-gray-900 border-none outline-none placeholder-gray-300 p-0 focus:ring-0 mt-2"
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div className="space-y-6">
              <div className="flex items-center gap-6">
                <label className="w-24 text-gray-500 text-right text-sm">Customer</label>
                <input
                  type="text"
                  className="flex-1 border-b border-gray-300 hover:border-gray-400 focus:border-[#714B67] outline-none bg-transparent py-1.5 text-gray-900"
                  value={form.customer}
                  onChange={e => setForm(p => ({ ...p, customer: e.target.value }))}
                />
              </div>

              <div className="flex items-center gap-6 relative" ref={managerRef}>
                <label className="w-24 text-gray-500 text-right text-sm">Manager ID</label>
                <div className="flex-1 relative">
                  <input
                    type="text"
                    className="w-full border-b border-gray-300 hover:border-gray-400 focus:border-[#714B67] outline-none bg-transparent py-1.5 text-gray-900 cursor-text"
                    placeholder="Search manager..."
                    value={showManagerDrop ? managerSearch : (selectedManager ? `${selectedManager.first_name} ${selectedManager.last_name}` : '')}
                    onChange={e => {
                      setManagerSearch(e.target.value)
                      setShowManagerDrop(true)
                    }}
                    onFocus={() => {
                      setManagerSearch('')
                      setShowManagerDrop(true)
                    }}
                  />
                  {showManagerDrop && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 shadow-xl max-h-60 overflow-y-auto z-50">
                      {filteredManagers.map((emp: any) => (
                        <div 
                          key={emp.id} 
                          onClick={() => {
                            setForm(p => ({ ...p, manager_id: emp.id }))
                            setShowManagerDrop(false)
                          }}
                          className="px-3 py-2 hover:bg-gray-50 cursor-pointer flex items-center gap-2 text-sm"
                        >
                          {emp.avatar_url ? (
                            <img src={emp.avatar_url} className="w-6 h-6 rounded-full object-cover" />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px] text-gray-600">
                              {getInitials(emp.first_name, emp.last_name)}
                            </div>
                          )}
                          <span>{emp.first_name} {emp.last_name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex items-center gap-6">
                <label className="w-24 text-gray-500 text-right text-sm">Start Date</label>
                <div className="flex-1 relative border-b border-gray-300 hover:border-gray-400 focus-within:border-[#714B67]">
                  <input
                    type="date"
                    className="w-full outline-none bg-transparent py-1.5 text-gray-900 pr-8"
                    value={form.start_date}
                    onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))}
                  />
                </div>
              </div>

              <div className="flex items-center gap-6">
                <label className="w-24 text-gray-500 text-right text-sm">End Date</label>
                <div className="flex-1 relative border-b border-gray-300 hover:border-gray-400 focus-within:border-[#714B67]">
                  <input
                    type="date"
                    className="w-full outline-none bg-transparent py-1.5 text-gray-900 pr-8"
                    value={form.end_date}
                    onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-4 grid grid-cols-2 gap-12">
            <div className="flex items-start gap-6 relative" ref={membersRef}>
              <label className="w-24 text-gray-500 text-right text-sm mt-1">Members</label>
              <div className="flex-1 flex flex-wrap gap-2 items-center">
                {form.members.map((mId) => {
                  const emp = employees.find((e: any) => e.id === mId)
                  if (!emp) return null
                  return (
                    <div key={mId} className="flex items-center gap-1.5 bg-gray-100 rounded px-2 py-1 text-sm border border-gray-200">
                      {emp.avatar_url ? (
                        <img src={emp.avatar_url} className="w-4 h-4 rounded-full object-cover" />
                      ) : (
                        <div className="w-4 h-4 rounded-full bg-gray-300 flex items-center justify-center text-[8px] text-gray-700">
                          {getInitials(emp.first_name, emp.last_name)}
                        </div>
                      )}
                      <span>{emp.first_name}</span>
                      <button onClick={() => setForm(p => ({ ...p, members: p.members.filter(id => id !== mId) }))} className="text-gray-400 hover:text-red-500 ml-1">×</button>
                    </div>
                  )
                })}
                <button 
                  className="px-3 py-1 bg-gray-50 border border-gray-300 hover:bg-gray-100 text-sm rounded text-gray-600"
                  onClick={() => setShowMembersDrop(!showMembersDrop)}
                >
                  + Add Members
                </button>

                {showMembersDrop && (
                  <div className="absolute top-full left-32 mt-1 bg-white border border-gray-200 shadow-xl max-h-60 overflow-y-auto z-50 min-w-[200px]">
                    {employees.map((emp: any) => {
                      const isSelected = form.members.includes(emp.id)
                      return (
                        <div 
                          key={emp.id} 
                          onClick={() => {
                            if (isSelected) {
                              setForm(p => ({ ...p, members: p.members.filter(id => id !== emp.id) }))
                            } else {
                              setForm(p => ({ ...p, members: [...p.members, emp.id] }))
                            }
                          }}
                          className={`px-3 py-2 hover:bg-gray-50 cursor-pointer flex items-center gap-2 text-sm ${isSelected ? 'bg-gray-50' : ''}`}
                        >
                          <div className="w-4 h-4 border border-gray-300 rounded flex items-center justify-center mr-1">
                            {isSelected && <Check size={12} className="text-[#714B67]" />}
                          </div>
                          {emp.avatar_url ? (
                            <img src={emp.avatar_url} className="w-6 h-6 rounded-full object-cover" />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px] text-gray-600">
                              {getInitials(emp.first_name, emp.last_name)}
                            </div>
                          )}
                          <span>{emp.first_name} {emp.last_name}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-6 relative">
              <label className="w-24 text-gray-500 text-right text-sm mt-1">Labels</label>
              <div className="flex-1 flex flex-wrap gap-2 items-center">
                {form.tags.map(t => (
                  <div key={t} className="flex items-center gap-1.5 bg-blue-100 text-blue-800 rounded-full px-3 py-1 text-[11px] font-medium border border-blue-200">
                    <span>{t}</span>
                    <button onClick={() => setForm(p => ({ ...p, tags: p.tags.filter(tag => tag !== t) }))} className="text-blue-400 hover:text-blue-600 ml-1">×</button>
                  </div>
                ))}
                
                <input
                  type="text"
                  placeholder="+ Add label (press Enter)"
                  className="w-40 border-b border-gray-300 hover:border-gray-400 focus:border-[#714B67] outline-none bg-transparent py-1 text-sm text-gray-900"
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (tagInput.trim() && !form.tags.includes(tagInput.trim())) {
                        setForm(p => ({ ...p, tags: [...p.tags, tagInput.trim()] }))
                        setTagInput('')
                      }
                    }
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-gray-100 pt-8">
            <h3 className="text-gray-900 font-semibold mb-4">Description / Notes</h3>
            <textarea
              className="w-full h-32 p-3 border border-gray-200 outline-none focus:border-[#714B67] resize-none shadow-sm"
              placeholder="Project description..."
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
