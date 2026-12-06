import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Clock, MapPin, List, LayoutGrid, Activity, Phone, Mail } from 'lucide-react'
import type { Employee } from '../../lib/types'
import { dbQuery } from '../../lib/dbClient'
import { ContactModal } from '../../components/ContactModal'

export const getContactsFn = async () => {
  const rows = await dbQuery("SELECT * FROM employees WHERE status = 'active' ORDER BY first_name ASC")
  return rows as Employee[]
}

export const Route = createFileRoute('/contacts/')({ component: ContactsList })

function ContactsList() {
  const [search, setSearch] = useState('')
  const [selectedContact, setSelectedContact] = useState<Employee | null>(null)
  const [view, setView] = useState<'list' | 'kanban' | 'activity'>('kanban')

  const { data: contacts, isLoading } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => getContactsFn(),
  })

  const filtered = (contacts ?? []).filter((e) => {
    const full = `${e.first_name} ${e.last_name}`.toLowerCase()
    return (
      full.includes(search.toLowerCase()) ||
      e.email?.toLowerCase().includes(search.toLowerCase()) ||
      e.phone?.toLowerCase().includes(search.toLowerCase()) ||
      e.company?.toLowerCase().includes(search.toLowerCase())
    )
  })

  return (
    <div className="flex flex-col h-full bg-[#F9F9F9] overflow-hidden fade-in">
      {/* Top Bar matching Odoo purple with toggles */}
      <div className="h-12 flex items-center justify-between px-4 shadow-sm z-20 shrink-0 w-full" style={{ background: '#714B67', borderBottom: '1px solid #5a3c52' }}>
        <div className="flex items-center gap-4 text-sm text-white">
          <span className="font-semibold text-white">Contacts</span>
        </div>
        
        {/* Middle Search */}
        <div className="flex-1 max-w-xl flex justify-center px-4">
          <div className="flex items-center bg-white h-8 w-full border border-gray-300">
            <div className="flex items-center px-2 text-[#714B67] border-r border-gray-200 bg-gray-50 h-full text-xs font-semibold">
              <Search size={14} className="mr-1" />
              Open <span className="ml-1 text-gray-400">×</span>
            </div>
            <input 
              type="text" 
              placeholder="Search..." 
              className="flex-1 px-3 py-1 outline-none text-sm text-gray-800 bg-transparent"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* View Toggles matching the user screenshot */}
        <div className="flex items-center">
          <div className="flex bg-[#e5e7eb] border border-gray-300 rounded shadow-sm h-8 p-0.5 gap-0.5">
            <button 
              onClick={() => setView('list')}
              className={`px-2.5 h-full flex items-center justify-center transition-colors rounded-sm ${view === 'list' ? 'bg-[#e2d8e4] text-[#714B67] shadow-sm border border-[#714B67]/20' : 'text-gray-600 hover:bg-gray-200'}`}
            >
              <List size={16} />
            </button>
            <button 
              onClick={() => setView('kanban')}
              className={`px-2.5 h-full flex items-center justify-center transition-colors rounded-sm ${view === 'kanban' ? 'bg-[#e2d8e4] text-[#714B67] shadow-sm border border-[#714B67]/20' : 'text-gray-600 hover:bg-gray-200'}`}
            >
              <LayoutGrid size={16} />
            </button>
            <button 
              onClick={() => setView('activity')}
              className={`px-2.5 h-full flex items-center justify-center transition-colors rounded-sm ${view === 'activity' ? 'bg-[#e2d8e4] text-[#714B67] shadow-sm border border-[#714B67]/20' : 'text-gray-600 hover:bg-gray-200'}`}
            >
              <Clock size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {isLoading ? (
          <div className="py-12 text-center text-gray-500">
            Loading contacts...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-gray-500">
            No contacts found
          </div>
        ) : view === 'kanban' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((emp) => (
              <div
                key={emp.id}
                onClick={() => setSelectedContact(emp)}
                className="bg-white border border-gray-300 p-4 hover:border-gray-400 transition-colors cursor-pointer shadow-sm flex flex-col relative min-h-[160px]"
              >
                <div className="flex gap-4">
                  <div className="w-20 h-20 shrink-0 border border-gray-200 bg-gray-50 flex items-center justify-center">
                    {emp.avatar_url ? (
                      <img src={emp.avatar_url} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-2xl font-bold text-gray-400">
                        {emp.first_name[0]}{emp.last_name[0]}
                      </span>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0 pt-1">
                    <h3 className="font-bold text-[15px] text-gray-900 truncate mb-1">
                      {emp.first_name} {emp.last_name}
                    </h3>
                    {emp.company && (
                      <div className="text-[12px] text-gray-600 truncate mb-2">
                        {emp.company}
                      </div>
                    )}
                    
                    <div className="space-y-1 text-[12px] text-gray-500">
                      {emp.email && (
                        <div className="flex items-center gap-2 truncate">
                          <Mail size={12} className="shrink-0 text-gray-400" />
                          <span className="truncate">{emp.email}</span>
                        </div>
                      )}
                      {emp.phone && (
                        <div className="flex items-center gap-2 truncate">
                          <Phone size={12} className="shrink-0 text-gray-400" />
                          <span className="truncate">{emp.phone}</span>
                        </div>
                      )}
                      {(emp.work_location || emp.address) && (
                        <div className="flex items-center gap-2 truncate">
                          <MapPin size={12} className="shrink-0 text-gray-400" />
                          <span className="truncate">{emp.work_location || emp.address?.split(',').pop()?.trim()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom section with tags / icons */}
                <div className="mt-auto pt-2 flex justify-between items-end">
                  <div className="flex gap-1 flex-wrap">
                    {emp.department && (
                      <span className="text-[9px] px-1.5 py-0.5 bg-green-100 text-green-700 font-semibold truncate max-w-[100px]">
                        {emp.department}
                      </span>
                    )}
                  </div>
                  <Clock size={12} className="text-gray-400" />
                </div>
              </div>
            ))}
          </div>
        ) : view === 'list' ? (
          <div className="bg-white border border-gray-300 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-300 text-gray-500">
                  <th className="text-left font-semibold px-4 py-2">Name</th>
                  <th className="text-left font-semibold px-4 py-2">Phone</th>
                  <th className="text-left font-semibold px-4 py-2">Email</th>
                  <th className="text-center font-semibold px-4 py-2 w-24">Activities</th>
                  <th className="text-left font-semibold px-4 py-2">Country</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((emp) => (
                  <tr
                    key={emp.id}
                    onClick={() => setSelectedContact(emp)}
                    className="border-b border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-2 font-medium text-gray-900">
                      {emp.first_name} {emp.last_name}
                    </td>
                    <td className="px-4 py-2 text-gray-600">
                      {emp.phone || '-'}
                    </td>
                    <td className="px-4 py-2 text-gray-600">
                      {emp.email || '-'}
                    </td>
                    <td className="px-4 py-2 text-center text-gray-400">
                      <Clock size={14} className="inline-block" />
                    </td>
                    <td className="px-4 py-2 text-gray-600">
                      {emp.address ? emp.address.split(',').pop()?.trim() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-gray-500">
            Activity view coming soon.
          </div>
        )}
      </div>

      {selectedContact && (
        <ContactModal employee={selectedContact} onClose={() => setSelectedContact(null)} />
      )}
    </div>
  )
}
