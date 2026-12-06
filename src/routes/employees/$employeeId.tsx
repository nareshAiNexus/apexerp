import { createFileRoute, useNavigate, useParams } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, useEffect } from 'react'
import { ChevronLeft, Save, Building2, MapPin, CheckCircle, Mail, Phone, Settings as SettingsIcon } from 'lucide-react'
import type { Employee } from '../../lib/types'
import { dbQuery } from '../../lib/dbClient'

export const getEmployeeFn = async (id: string) => {
  if (id === 'new') return null
  const rows = await dbQuery('SELECT * FROM employees WHERE id = $1', [id])
  return rows[0] as Employee
}

const saveEmployeeFn = async (payload: Partial<Employee>) => {
  if (payload.id && payload.id !== 'new') {
    await dbQuery(
      `UPDATE employees SET 
        first_name = $1, last_name = $2, email = $3, phone = $4, department = $5, 
        role = $6, employment_type = $7, salary = $8, hire_date = $9, status = $10, address = $11,
        company = $12, manager_id = $13, job_title = $14, job_position = $15, work_address = $16, work_location = $17, work_mobile = $18
       WHERE id = $19`,
      [
        payload.first_name, payload.last_name, payload.email, payload.phone, payload.department,
        payload.role, payload.employment_type, payload.salary, payload.hire_date, payload.status, payload.address,
        payload.company, payload.manager_id, payload.job_title, payload.job_position, payload.work_address, payload.work_location, payload.work_mobile,
        payload.id
      ]
    )
    return payload.id
  } else {
    const rows = await dbQuery(
      `INSERT INTO employees (
        first_name, last_name, email, phone, department, role, employment_type, salary, hire_date, status, address,
        company, manager_id, job_title, job_position, work_address, work_location, work_mobile
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) RETURNING id`,
      [
        payload.first_name, payload.last_name, payload.email, payload.phone, payload.department,
        payload.role, payload.employment_type, payload.salary, payload.hire_date, payload.status, payload.address,
        payload.company, payload.manager_id, payload.job_title, payload.job_position, payload.work_address, payload.work_location, payload.work_mobile
      ]
    )
    return rows[0].id
  }
}

export const Route = createFileRoute('/employees/$employeeId')({ component: EmployeeDetail })

function EmployeeDetail() {
  const { employeeId } = Route.useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState('work')

  const { data: employee, isLoading } = useQuery({
    queryKey: ['employee', employeeId],
    queryFn: () => getEmployeeFn(employeeId),
    enabled: !!employeeId
  })

  const { data: allEmployees } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => {
      const rows = await dbQuery('SELECT id, first_name, last_name FROM employees')
      return rows as Employee[]
    }
  })

  const [form, setForm] = useState<Partial<Employee>>({})

  useEffect(() => {
    if (employee) {
      setForm(employee)
    } else if (employeeId === 'new') {
      setForm({
        first_name: '', last_name: '', status: 'active', employment_type: 'full_time'
      })
    }
  }, [employee, employeeId])

  const [savedSuccess, setSavedSuccess] = useState(false)

  const saveMutation = useMutation({
    mutationFn: (data: Partial<Employee>) => saveEmployeeFn(data),
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      queryClient.invalidateQueries({ queryKey: ['employee', id] })
      setSavedSuccess(true)
      setTimeout(() => setSavedSuccess(false), 3000)
      if (employeeId === 'new') {
        navigate({ to: '/employees/$employeeId', params: { employeeId: id }, replace: true })
      }
    }
  })

  const handleSave = () => {
    saveMutation.mutate(form)
  }

  const set = (k: keyof Employee, v: any) => {
    setForm(prev => ({ ...prev, [k]: v }))
  }

  if (isLoading) return <div className="p-8 text-gray-500">Loading...</div>

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">

      {/* Control Bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200 bg-gray-50 shrink-0">
        <div className="flex gap-2 items-center">
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending || savedSuccess}
            className={`px-4 py-1.5 text-white text-sm font-medium rounded transition-colors ${savedSuccess ? 'bg-green-600 hover:bg-green-700' : 'bg-[#714B67] hover:bg-[#5a3c52]'}`}
          >
            {saveMutation.isPending ? 'Saving...' : savedSuccess ? 'Saved!' : 'Save'}
          </button>
          <button
            onClick={() => navigate({ to: '/employees' })}
            className="px-4 py-1.5 border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 text-sm font-medium rounded transition-colors"
          >
            Discard
          </button>
          
          {savedSuccess && (
            <span className="text-sm text-green-600 ml-2 font-medium flex items-center fade-in">
              <CheckCircle size={14} className="mr-1" /> All changes saved
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-gray-100/50 p-6">
        <div className="max-w-5xl mx-auto bg-white border border-gray-200 rounded shadow-sm">

          {/* Card Header */}
          <div className="p-6 pb-0 flex gap-6 relative">

            {/* Action buttons top right */}
            <div className="absolute top-6 right-6 flex items-center gap-2">
              <span className="px-3 py-1 border border-green-200 bg-green-50 text-green-700 text-xs font-bold rounded-full flex items-center gap-1.5 shadow-sm">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                Present
              </span>
            </div>

            <div className="w-32 h-32 bg-gray-100 border border-gray-200 rounded shrink-0 flex items-center justify-center overflow-hidden shadow-inner">
              {form.avatar_url ? (
                <img src={form.avatar_url} className="w-full h-full object-cover" />
              ) : (
                <span className="text-gray-400 text-3xl font-bold">
                  {form.first_name?.[0] || '?'}{form.last_name?.[0]}
                </span>
              )}
            </div>

            <div className="flex-1 flex flex-col justify-center">
              <input
                type="text"
                placeholder="Employee's Name"
                className="text-3xl font-normal text-gray-900 border-none outline-none placeholder-gray-300 mb-2 p-0 w-full focus:ring-0"
                value={`${form.first_name || ''} ${form.last_name || ''}`.trim()}
                onChange={(e) => {
                  const parts = e.target.value.split(' ')
                  set('first_name', parts[0] || '')
                  set('last_name', parts.slice(1).join(' ') || '')
                }}
              />
              <input
                type="text"
                placeholder="Job Position"
                className="text-sm text-gray-500 border-none outline-none placeholder-gray-300 mb-4 p-0 w-full focus:ring-0"
                value={form.job_position || ''}
                onChange={e => set('job_position', e.target.value)}
              />

              <div className="flex flex-col gap-1.5 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Mail size={14} className="text-[#714B67]" />
                  <input
                    type="email"
                    placeholder="Work Email"
                    className="border-none outline-none p-0 focus:ring-0 w-64 bg-transparent"
                    value={form.email || ''}
                    onChange={e => set('email', e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Phone size={14} className="text-[#714B67]" />
                  <input
                    type="text"
                    placeholder="Work Phone"
                    className="border-none outline-none p-0 focus:ring-0 w-64 bg-transparent"
                    value={form.phone || ''}
                    onChange={e => set('phone', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Tabs Navigation */}
          <div className="flex items-center gap-6 px-6 mt-6 border-b border-gray-200">
            {['Work', 'Resume', 'Certifications', 'Personal', 'Payroll', 'Badges', 'Settings'].map(t => (
              <button
                key={t}
                onClick={() => setActiveTab(t.toLowerCase())}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === t.toLowerCase()
                    ? 'border-[#714B67] text-[#714B67]'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {activeTab === 'work' && (
              <div className="flex gap-12">
                <div className="flex-1 space-y-8">
                  {/* WORK section */}
                  <div>
                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-4 pb-1 border-b border-gray-100">Work</h3>
                    <div className="grid grid-cols-[140px_1fr] gap-y-4 items-center text-sm">
                      <label className="text-gray-500">Company</label>
                      <input
                        type="text"
                        className="w-full border-b border-transparent hover:border-gray-300 focus:border-[#714B67] outline-none bg-transparent"
                        value={form.company || ''}
                        onChange={e => set('company', e.target.value)}
                      />

                      <label className="text-gray-500">Department</label>
                      <input
                        type="text"
                        className="w-full border-b border-transparent hover:border-gray-300 focus:border-[#714B67] outline-none bg-transparent"
                        value={form.department || ''}
                        onChange={e => set('department', e.target.value)}
                      />

                      <label className="text-gray-500">Job Title</label>
                      <input
                        type="text"
                        className="w-full border-b border-transparent hover:border-gray-300 focus:border-[#714B67] outline-none bg-transparent"
                        value={form.job_title || ''}
                        onChange={e => set('job_title', e.target.value)}
                      />

                      <label className="text-gray-500">Manager</label>
                      <select
                        className="w-full border-b border-transparent hover:border-gray-300 focus:border-[#714B67] outline-none bg-transparent"
                        value={form.manager_id || ''}
                        onChange={e => set('manager_id', e.target.value)}
                      >
                        <option value="">-</option>
                        {allEmployees?.map(e => (
                          <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* LOCATION section */}
                  <div>
                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-4 pb-1 border-b border-gray-100">Location</h3>
                    <div className="grid grid-cols-[140px_1fr] gap-y-4 items-center text-sm">
                      <label className="text-gray-500">Work Address</label>
                      <input
                        type="text"
                        className="w-full border-b border-transparent hover:border-gray-300 focus:border-[#714B67] outline-none bg-transparent"
                        value={form.work_address || ''}
                        onChange={e => set('work_address', e.target.value)}
                      />

                      <label className="text-gray-500">Work Location</label>
                      <input
                        type="text"
                        className="w-full border-b border-transparent hover:border-gray-300 focus:border-[#714B67] outline-none bg-transparent"
                        value={form.work_location || ''}
                        onChange={e => set('work_location', e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Organization Chart */}
                <div className="flex-1">
                  <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-4 pb-1 border-b border-gray-100">Organization Chart</h3>

                  <div className="border border-gray-100 rounded-lg p-6 bg-gray-50/50 flex flex-col items-center justify-center text-center text-gray-400 min-h-[200px]">
                    <Building2 size={32} className="mb-2 opacity-50" />
                    <p className="text-sm">Set a manager or reports to show the organization chart.</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab !== 'work' && (
              <div className="py-20 text-center text-gray-400">
                This tab is under construction in this demo.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
