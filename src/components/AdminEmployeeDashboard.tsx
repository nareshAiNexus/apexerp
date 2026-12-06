/**
 * AdminEmployeeDashboard
 *
 * Shows all employees as small cards with a present/absent badge
 * based on today's attendance record. Includes a search filter.
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Users, Briefcase, Mail, Phone, Clock } from 'lucide-react'
import { dbQuery } from '../lib/dbClient'
import { Link } from '@tanstack/react-router'

// ─── Types ────────────────────────────────────────────────────────────────────

type EmployeePresence = {
  id: string
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  department: string | null
  role: string | null
  avatar_url: string | null
  // present if there is an attendance row today with status in (present, late, remote)
  present: boolean
  attendance_status: string | null
}

// ─── Status badge styles ──────────────────────────────────────────────────────

function presenceBadge(status: string | null) {
  if (!status) return { label: 'Absent', bg: '#ffebee', color: '#c62828' }
  switch (status) {
    case 'present': return { label: 'Present', bg: '#e6f4ea', color: '#1e7e34' }
    case 'late':    return { label: 'Late',    bg: '#fff3e0', color: '#e65100' }
    case 'remote':  return { label: 'Remote',  bg: '#ede7f6', color: '#4527a0' }
    case 'half_day':return { label: 'Half Day',bg: '#e3f2fd', color: '#1565c0' }
    default:        return { label: 'Absent',  bg: '#ffebee', color: '#c62828' }
  }
}

/** Generate a simple avatar initials from first + last name. */
function initials(first: string, last: string) {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase()
}

/** Deterministic bg color based on name. */
const AVATAR_COLORS = ['#3b5998', '#d9534f', '#5bc0de', '#f0ad4e', '#5cb85c', '#6f42c1', '#17a2b8', '#e83e8c']
function avatarBg(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + (hash << 5) - hash
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

// ─── Employee Card ────────────────────────────────────────────────────────────

function EmployeeCard({ emp }: { emp: EmployeePresence }) {
  const isOnline = emp.present
  
  const firstInitial = (emp.first_name?.[0] || 'A').toUpperCase()

  return (
    <div
      className="flex flex-row border slide-up bg-white relative shadow-sm hover:border-gray-400 cursor-pointer transition-colors"
      style={{ borderColor: 'var(--border)', width: '364px', height: '156px' }}
    >
      {/* Left Avatar Section */}
      <div 
        className="w-[103px] h-full flex-shrink-0 flex items-center justify-center text-5xl text-white font-light border-r overflow-hidden"
        style={{ background: avatarBg(emp.id), borderColor: 'var(--border)' }}
      >
        {emp.avatar_url ? (
          <img 
            src={emp.avatar_url} 
            alt="avatar" 
            className="w-full h-full object-cover" 
            style={{ imageRendering: 'high-quality', transform: 'translateZ(0)' }} 
          />
        ) : (
          firstInitial
        )}
      </div>

      {/* Right Content Section */}
      <div className="flex-1 p-2 pl-3 flex flex-col relative">
        <div className="pr-6">
          <h3 className="font-medium text-[14px] text-gray-900 truncate mb-2">
            {emp.first_name} {emp.last_name}
          </h3>

          <div className="space-y-1.5 text-[13px] text-gray-600">
            {emp.role && (
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <Briefcase size={14} className="text-[#714B67] flex-shrink-0" />
                <span className="truncate">{emp.role}</span>
              </div>
            )}
            {emp.email && (
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <Mail size={14} className="text-[#714B67] flex-shrink-0" />
                <span className="truncate">{emp.email}</span>
              </div>
            )}
            {emp.phone && (
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <Phone size={14} className="text-[#714B67] flex-shrink-0" />
                <span className="truncate">{emp.phone}</span>
              </div>
            )}
          </div>
        </div>

        <div className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full shadow-sm" style={{ background: isOnline ? '#22c55e' : '#9ca3af' }} />

        <div className="mt-auto flex items-center justify-between">
          <div className="flex gap-1 flex-wrap">
            {emp.department ? (
               <span className="inline-block px-2 py-0.5 text-[11px] font-medium bg-teal-100 text-teal-800 rounded-full truncate max-w-[100px]">
                 {emp.department}
               </span>
            ) : <div />}
          </div>
          <div className="flex items-center gap-1.5">
             <div className="w-5 h-5 bg-[#714B67] rounded-full flex items-center justify-center overflow-hidden border border-white shadow-sm">
               <span className="text-[9px] font-bold text-white">M</span>
             </div>
             <Clock size={15} className="text-gray-400 hover:text-gray-600" />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function AdminEmployeeDashboard() {
  const [search, setSearch] = useState('')
  const today = new Date().toISOString().split('T')[0]

  // Fetch all active employees + today's attendance in one query via LEFT JOIN
  const { data: employees = [], isLoading } = useQuery<EmployeePresence[]>({
    queryKey: ['admin-presence', today],
    queryFn: async () => {
      const rows = await dbQuery(
        `SELECT
           e.id, e.first_name, e.last_name, e.email, e.phone, e.department, e.role, e.avatar_url,
           a.status AS attendance_status
         FROM employees e
         LEFT JOIN attendance a
           ON a.employee_id = e.id AND a.date = $1
         WHERE e.status = 'active'
         ORDER BY e.first_name, e.last_name`,
        [today]
      )
      return rows.map((r: any) => ({
        ...r,
        present: ['present', 'late', 'remote', 'half_day'].includes(r.attendance_status),
      }))
    },
  })

  // Stats
  const presentCount = employees.filter(e => e.present).length
  const absentCount = employees.length - presentCount

  const filtered = search.trim()
    ? employees.filter(e =>
        e.present &&
        `${e.first_name} ${e.last_name} ${e.department ?? ''} ${e.role ?? ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
      )
    : employees.filter(e => e.present)

  const { data: invMetrics } = useQuery({
    queryKey: ['admin-inventory-metrics'],
    queryFn: async () => {
      const res = await dbQuery(`
        SELECT 
          COUNT(CASE WHEN category = 'system' THEN 1 END) as system_count,
          COUNT(CASE WHEN category = 'electronics' THEN 1 END) as electronics_count,
          COUNT(CASE WHEN category = 'other' THEN 1 END) as other_count,
          COUNT(CASE WHEN working_condition = 'not_working' OR status = 'in_repair' THEN 1 END) as repair_count
        FROM assets
      `)
      return res[0]
    }
  })

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Admin Dashboard
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Today's overview — {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="mb-6">
        <div className="space-y-3 max-w-2xl">
          <h2 className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Employee Attendance</h2>
          <div className="flex gap-4">
            <div
              className="flex-1 flex items-center gap-2 px-4 py-2.5 rounded-lg border"
              style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
            >
              <Users size={14} style={{ color: 'var(--text-secondary)' }} />
              <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{employees.length}</span>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Total</span>
            </div>
            <div
              className="flex-1 flex items-center gap-2 px-4 py-2.5 rounded-lg border"
              style={{ borderColor: '#c8e6c9', background: '#e8f5e9' }}
            >
              <span className="text-sm font-semibold" style={{ color: '#2e7d32' }}>{presentCount}</span>
              <span className="text-xs" style={{ color: '#2e7d32' }}>Present</span>
            </div>
            <div
              className="flex-1 flex items-center gap-2 px-4 py-2.5 rounded-lg border"
              style={{ borderColor: '#ffcdd2', background: '#ffebee' }}
            >
              <span className="text-sm font-semibold" style={{ color: '#c62828' }}>{absentCount}</span>
              <span className="text-xs" style={{ color: '#c62828' }}>Absent</span>
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-5 max-w-xs">
        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
        <input
          id="admin-employee-search"
          type="text"
          placeholder="Search employees..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-8 pr-3 py-2 rounded-md border text-sm"
          style={{ borderColor: 'var(--border)', background: 'var(--bg)', color: 'var(--text-primary)' }}
        />
      </div>

      {/* Employee cards grid */}
      {isLoading ? (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
          {search ? 'No employees match your search' : 'No active employees found'}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(emp => (
            <EmployeeCard key={emp.id} emp={emp} />
          ))}
        </div>
      )}

      {/* Inventory Overview (moved to bottom) */}
      <div className="mt-10 mb-6">
        <div className="space-y-3 max-w-2xl">
          <h2 className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Inventory Overview</h2>
          <div className="flex gap-4">
            <div
              className="flex-1 flex flex-col justify-center px-4 py-2.5 rounded-lg border"
              style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
            >
              <span className="text-sm font-semibold text-blue-600">{invMetrics?.system_count || 0}</span>
              <span className="text-xs text-gray-500">Systems</span>
            </div>
            <div
              className="flex-1 flex flex-col justify-center px-4 py-2.5 rounded-lg border"
              style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
            >
              <span className="text-sm font-semibold text-purple-600">{invMetrics?.electronics_count || 0}</span>
              <span className="text-xs text-gray-500">Electronics</span>
            </div>
            <div
              className="flex-1 flex flex-col justify-center px-4 py-2.5 rounded-lg border"
              style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
            >
              <span className="text-sm font-semibold text-orange-600">{invMetrics?.repair_count || 0}</span>
              <span className="text-xs text-gray-500">In Repair</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
