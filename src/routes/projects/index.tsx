import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { dbQuery } from '../../lib/dbClient'
import { useState } from 'react'
import { Star, Clock, Search, MoreHorizontal, User, Plus, Flag } from 'lucide-react'
import { RadialAssignees } from '../../components/RadialAssignees'

export const Route = createFileRoute('/projects/')({
  component: ProjectsPage,
})

type ProjectInfo = {
  id: string
  name: string
  customer: string | null
  start_date: string | null
  end_date: string | null
  status: string
  tags: string[]
  manager_id: string | null
  members: string[]
  manager_avatar: string | null
  manager_first: string | null
  manager_last: string | null
  total_tasks: number
  completed_tasks: number
}

function ProjectsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-avatars'],
    queryFn: () => dbQuery("SELECT id, first_name, last_name, avatar_url FROM employees")
  })

  const { data: projects = [], isLoading } = useQuery<ProjectInfo[]>({
    queryKey: ['projects-list'],
    queryFn: async () => {
      const rows = await dbQuery(`
        SELECT 
          p.*,
          e.avatar_url as manager_avatar,
          e.first_name as manager_first,
          e.last_name as manager_last,
          COUNT(t.id) as total_tasks,
          COUNT(CASE WHEN t.is_completed = true OR t.status = 'done' THEN 1 END) as completed_tasks
        FROM projects p
        LEFT JOIN employees e ON p.manager_id = e.id
        LEFT JOIN tasks t ON p.id = t.project_id
        GROUP BY p.id, e.id
        ORDER BY p.created_at DESC
      `)
      return rows
    }
  })

  const filtered = projects.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return ''
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  // Tag colors mapping
  const tagColors = [
    'bg-blue-200 text-blue-900',
    'bg-orange-200 text-orange-900',
    'bg-purple-200 text-purple-900',
    'bg-teal-200 text-teal-900',
  ]

  return (
    <div className="fade-in max-w-[1400px] mx-auto h-[calc(100vh-100px)] flex flex-col">
      <div className="mb-6 flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Projects</h1>
          <p className="text-sm mt-1 text-gray-500">Manage your ongoing projects</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-white border border-gray-300 px-3 py-1.5 w-64 shadow-sm">
            <Search size={14} className="text-gray-400 mr-2" />
            <input 
              type="text" 
              placeholder="Search projects..." 
              className="flex-1 outline-none text-sm text-gray-800 bg-transparent"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Link 
            to="/projects/new" 
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition-all hover:opacity-90"
            style={{ background: 'var(--text-primary)', color: '#ffffff' }}
          >
            <Plus size={16} />
            Create Project
          </Link>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="text-gray-500 py-10">Loading...</div>
        ) : (
          <div className="flex flex-wrap gap-4">
            {filtered.map(p => {
              // Combine manager and members for display
              const allAssignees = Array.from(new Set([p.manager_id, ...(p.members || [])])).filter(Boolean) as string[]

              return (
                <div 
                  key={p.id}
                  onClick={() => navigate({ to: '/projects/$projectId', params: { projectId: p.id } })}
                  className="bg-white border-l-[3px] border border-gray-300 shadow-sm p-4 hover:shadow-md cursor-pointer transition-all relative flex flex-col"
                  style={{ width: '360px', height: '180px', borderLeftColor: '#714B67' }}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-start gap-1.5">
                      <Star size={16} className="mt-0.5 text-yellow-400 fill-yellow-400 shrink-0" />
                      <h3 className="text-lg text-[#1e3a8a] font-medium leading-tight hover:underline">
                        {p.name}
                      </h3>
                    </div>
                    <div className="w-5 h-5 rounded-full bg-green-600 ml-2" />
                  </div>

                  <div className="space-y-1 mb-3 text-[13px] text-gray-600">
                    {p.customer && (
                      <div className="flex items-center gap-1.5">
                        <User size={14} className="shrink-0" />
                        <span className="truncate">{p.customer}</span>
                      </div>
                    )}
                    {(p.start_date || p.end_date) && (
                      <div className="flex items-center gap-1.5">
                        <Clock size={14} className="shrink-0" />
                        <span>{formatDate(p.start_date)} ➔ {formatDate(p.end_date)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-1.5 flex-wrap mb-4">
                    {p.tags?.map((t, idx) => (
                      <span 
                        key={t} 
                        className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${tagColors[idx % tagColors.length]}`}
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="mt-auto flex justify-between items-end">
                    <div className="flex items-center gap-3 text-[13px] font-medium text-[#1e3a8a]">
                      <span className="font-bold">{p.total_tasks} <span className="font-normal text-gray-600">Tasks</span></span>
                      
                      <div className="flex items-center gap-1 text-red-600">
                        <Flag size={14} className="fill-red-600" />
                        <span>{p.completed_tasks}/{p.total_tasks}</span>
                      </div>

                      <Clock size={14} className="text-[#1e3a8a]" />
                    </div>

                    <div className="flex items-center gap-2">
                      <RadialAssignees assignees={allAssignees} employees={employees} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
