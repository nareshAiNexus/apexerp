import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState, useMemo } from 'react'
import { Search, Plus, Building2, Users, Clock, Settings, Mail, Phone, Building } from 'lucide-react'
import type { Employee } from '../../lib/types'
import { dbQuery } from '../../lib/dbClient'

export const getEmployeesFn = async () => {
  const rows = await dbQuery('SELECT * FROM employees ORDER BY created_at DESC')
  return rows as Employee[]
}

export const Route = createFileRoute('/employees/')({ component: EmployeesList })

function EmployeesList() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null)
  const [selectedDept, setSelectedDept] = useState<string | null>(null)

  const { data: employees, isLoading } = useQuery({
    queryKey: ['employees'],
    queryFn: () => getEmployeesFn(),
  })

  // Derive departments directly instead of nesting in companies
  const departments = useMemo(() => {
    const list: Record<string, number> = {}
    employees?.forEach(emp => {
      const dept = emp.department || 'General'
      if (!list[dept]) list[dept] = 0
      list[dept]++
    })
    return list
  }, [employees])

  const filtered = useMemo(() => {
    return (employees ?? []).filter((e) => {
      const full = `${e.first_name} ${e.last_name}`.toLowerCase()
      const matchesSearch = search ? full.includes(search.toLowerCase()) || e.email?.toLowerCase().includes(search.toLowerCase()) : true
      const matchesDept = selectedDept ? (e.department || 'General') === selectedDept : true
      return matchesSearch && matchesDept
    })
  }, [employees, search, selectedDept])

  const getStatusColor = (status: string) => {
    if (status === 'active') return '#22c55e'
    if (status === 'on_leave') return '#f59e0b'
    return '#9ca3af'
  }

  const navigateToEmployee = (id: string) => {
    navigate({ to: '/employees/$employeeId', params: { employeeId: id } })
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-white">
      {/* Main Content Area (Below Top Bar) */}
      <div className="flex h-full w-full p-0">
        {/* Left Sidebar - Tree View */}
        <div className="w-64 border-r border-gray-200 flex flex-col shrink-0 overflow-y-auto bg-gray-50">
          <div className="p-4 border-b border-gray-200 bg-white">
            <button
              onClick={() => navigate({ to: '/employees/new' })}
              className="w-full flex items-center justify-center gap-2 bg-[#714B67] hover:bg-[#5a3c52] text-white py-1.5 rounded text-sm font-medium transition-colors"
            >
              <Plus size={16} /> New Employee
            </button>
          </div>

          <div className="p-4 flex-1">
            {/* COMPANY TREE */}
            {/* <div className="mb-6">
              <div className="flex items-center gap-2 text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-2">
                <Building2 size={14} /> COMPANY
              </div>
              <div
                className={`flex items-center justify-between px-2 py-1.5 rounded text-sm cursor-pointer ${!selectedCompany ? 'bg-blue-100 text-blue-900' : 'hover:bg-gray-200'}`}
                onClick={() => { setSelectedCompany(null); setSelectedDept(null) }}
              >
                <span>All</span>
                <span className="text-xs text-gray-500">{employees?.length || 0}</span>
              </div>
              {Object.entries(companies).map(([compName, compData]) => (
                <div
                  key={compName}
                  className={`flex items-center justify-between px-2 py-1.5 rounded text-sm cursor-pointer ${selectedCompany === compName ? 'bg-blue-100 text-blue-900' : 'hover:bg-gray-200'}`}
                  onClick={() => { setSelectedCompany(compName); setSelectedDept(null) }}
                >
                  <span className="truncate max-w-[160px]">{compName}</span>
                  <span className="text-xs text-gray-500">{compData.count}</span>
                </div>
              ))}
            </div> */}

            {/* DEPARTMENT TREE */}
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-2">
                <Users size={14} /> DEPARTMENT
              </div>
              <div
                className={`flex items-center justify-between px-2 py-1.5 rounded text-sm cursor-pointer ${!selectedDept ? 'bg-blue-100 text-blue-900' : 'hover:bg-gray-200'}`}
                onClick={() => setSelectedDept(null)}
              >
                <span>All</span>
                <span className="text-xs text-gray-500">{employees?.length || 0}</span>
              </div>

              {Object.entries(departments).map(([deptName, count]) => (
                <div
                  key={deptName}
                  className={`flex items-center justify-between px-2 py-1.5 ml-3 rounded text-sm cursor-pointer ${selectedDept === deptName ? 'bg-black text-white' : 'hover:bg-gray-200'}`}
                  onClick={() => setSelectedDept(deptName)}
                >
                  <span className="truncate max-w-[140px]">{deptName}</span>
                  <span className={`text-xs ${selectedDept === deptName ? 'text-gray-300' : 'text-gray-500'}`}>{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Main Area - Grid of Cards */}
        <div className="flex-1 flex flex-col min-w-0 bg-gray-50/30">
          <div className="h-14 border-b border-gray-200 flex items-center justify-between px-6 bg-white shrink-0">
            <h2 className="text-lg text-gray-800">
              {selectedDept || selectedCompany || 'All Employees'}
            </h2>
            <div className="relative w-64">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search..."
                className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded text-sm outline-none focus:border-[#714B67]"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {isLoading ? (
              <div className="text-center text-gray-500 py-10">Loading...</div>
            ) : filtered.length === 0 ? (
              <div className="text-center text-gray-500 py-10">No employees match your filters.</div>
            ) : (
              <div className="flex flex-wrap gap-4">
                {filtered.map(emp => (
                  <div
                    key={emp.id}
                    className="bg-white border border-gray-300 hover:border-gray-400 transition-colors cursor-pointer shadow-sm flex relative"
                    style={{ width: '364px', height: '156px' }}
                    onClick={() => navigateToEmployee(emp.id)}
                  >
                    {/* Full height image on the left */}
                    <div className="w-[103px] h-full shrink-0 border-r border-gray-200 flex items-center justify-center overflow-hidden" style={{ background: '#e5e7eb' }}>
                      {emp.avatar_url ? (
                        <img 
                          src={emp.avatar_url} 
                          className="w-full h-full object-cover" 
                          style={{ imageRendering: 'high-quality', transform: 'translateZ(0)' }} 
                        />
                      ) : (
                        <span className="text-5xl font-semibold text-gray-400">
                          {emp.first_name[0]}
                        </span>
                      )}
                    </div>
                    
                    {/* Content Area */}
                    <div className="flex-1 min-w-0 p-2 pl-3 flex flex-col relative">
                      <div className="pr-6">
                        <h3 className="font-medium text-[14px] text-gray-900 truncate mb-2">
                          {emp.first_name} {emp.last_name}
                        </h3>
                        
                        <div className="space-y-1.5 text-[13px] text-gray-600">
                          {emp.job_title && (
                            <div className="flex items-center gap-2 truncate">
                              <Building size={14} className="shrink-0 text-[#714B67]" />
                              <span className="truncate">{emp.job_title}</span>
                            </div>
                          )}
                          {emp.email && (
                            <div className="flex items-center gap-2 truncate">
                              <Mail size={14} className="shrink-0 text-[#714B67]" />
                              <span className="truncate">{emp.email}</span>
                            </div>
                          )}
                          {emp.work_mobile && (
                            <div className="flex items-center gap-2 truncate">
                              <Phone size={14} className="shrink-0 text-[#714B67]" />
                              <span className="truncate">{emp.work_mobile}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Status Dot (Top Right) */}
                      <div
                        className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full shadow-sm"
                        style={{ background: getStatusColor(emp.status) }}
                        title={emp.status}
                      />

                      {/* Bottom section with tags / icons */}
                      <div className="mt-auto flex justify-between items-end">
                        <div className="flex gap-1 flex-wrap">
                          {emp.tags && emp.tags.length > 0 ? (
                            <span className="text-[11px] px-2 py-0.5 bg-teal-100 text-teal-800 rounded-full font-medium truncate max-w-[100px]">
                              {emp.tags[0]}
                            </span>
                          ) : emp.department ? (
                            <span className="text-[11px] px-2 py-0.5 bg-teal-100 text-teal-800 rounded-full font-medium truncate max-w-[100px]">
                              {emp.department}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1.5">
                           {/* Placeholder for manager avatar */}
                           <div className="w-5 h-5 bg-[#714B67] rounded-full flex items-center justify-center overflow-hidden border border-white shadow-sm">
                             <span className="text-[9px] font-bold text-white">M</span>
                           </div>
                           <Clock size={15} className="text-gray-400 hover:text-gray-600" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
