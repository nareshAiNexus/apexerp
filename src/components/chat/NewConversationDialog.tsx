/**
 * NewConversationDialog — searchable command palette style modal for starting DMs or channels.
 */
import { useState, useMemo } from 'react'
import { X, Search, Hash, MessageSquare, Users } from 'lucide-react'
import { useChat } from '../../lib/ChatContext'
import { useAuth } from '../../lib/AuthContext'

type PresenceStatus = 'online' | 'on_leave' | 'offline'

function presenceColor(s: PresenceStatus) {
  return s === 'online' ? '#22c55e' : s === 'on_leave' ? '#f59e0b' : '#9ca3af'
}

function Avatar({ emp, size = 32 }: { emp: any; size?: number }) {
  const initials = `${emp?.first_name?.[0] || ''}${emp?.last_name?.[0] || ''}`.toUpperCase()
  const colors = ['#7c3aed','#2563eb','#0891b2','#059669','#d97706','#dc2626','#db2777']
  const idx = (emp?.first_name?.charCodeAt(0) || 0) % colors.length
  if (emp?.avatar_url) {
    return <img src={emp.avatar_url} alt={initials} style={{ width: size, height: size }} className="rounded-full object-cover flex-shrink-0" />
  }
  return (
    <div style={{ width: size, height: size, background: colors[idx], fontSize: size * 0.35 }} className="rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
      {initials}
    </div>
  )
}

export function NewConversationDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth()
  const { employees, presence, conversations, createConversation, openPopover, setSelectedConvId, loadMessages } = useChat()

  const [search, setSearch] = useState('')
  const [mode, setMode] = useState<'search' | 'create_channel'>('search')
  
  // Create channel state
  const [channelName, setChannelName] = useState('')
  const [parentId, setParentId] = useState<string>('') // empty string for top level

  const others = employees.filter(e => e.id !== user?.id)
  const channels = conversations.filter(c => c.type === 'group')

  const filteredEmployees = useMemo(() =>
    others.filter(e =>
      `${e.first_name} ${e.last_name} ${e.email || ''}`.toLowerCase().includes(search.toLowerCase())
    ),
    [others, search]
  )
  
  const filteredChannels = useMemo(() => 
    channels.filter(c => c.name?.toLowerCase().includes(search.toLowerCase())),
    [channels, search]
  )

  const handleSelectDm = async (userId: string) => {
    onClose()
    await openPopover(userId)
  }

  const handleSelectChannel = async (id: string) => {
    setSelectedConvId(id)
    await loadMessages(id)
    onClose()
  }

  const handleCreateChannel = async () => {
    if (!channelName.trim()) return
    
    // Instead of directly using API from fetch, we can use createConversation.
    // However, createConversation in chatContext expects (members: string[], name?: string)
    // and doesn't support parent_id currently directly. Let's do a direct fetch here to support it.
    
    try {
      const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: user?.id, 
          members: [user?.id], // initial member is creator
          name: channelName.trim(), 
          type: 'group',
          parent_id: parentId || null
        }),
      })
      
      if (res.ok) {
        const data = await res.json()
        setSelectedConvId(data.id)
        await loadMessages(data.id)
        onClose()
      }
    } catch (e) {
      console.error(e)
    }
  }

  if (mode === 'create_channel') {
    return (
      <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
        <div className="bg-white rounded-lg w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h2 className="text-lg font-bold text-gray-900">Create Channel</h2>
            <button className="text-gray-400 hover:text-gray-600" onClick={onClose}><X size={20}/></button>
          </div>
          
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Channel Name</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">#</span>
                <input
                  type="text"
                  autoFocus
                  value={channelName}
                  onChange={e => setChannelName(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                  className="w-full bg-gray-100 rounded-md py-2.5 pl-8 pr-3 text-sm text-gray-900 outline-none focus:ring-2 ring-blue-500/50"
                  placeholder="new-channel"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Nest Under (Optional)</label>
              <select
                value={parentId}
                onChange={e => setParentId(e.target.value)}
                className="w-full bg-gray-100 rounded-md py-2.5 px-3 text-sm text-gray-900 outline-none focus:ring-2 ring-blue-500/50 appearance-none"
              >
                <option value="">-- Top Level --</option>
                {channels.filter(c => !c.parent_id).map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          
          <div className="px-6 py-4 bg-gray-50 flex justify-end gap-2 border-t border-gray-200">
            <button onClick={() => setMode('search')} className="px-4 py-2 text-sm font-medium text-gray-700 hover:underline">Cancel</button>
            <button 
              onClick={handleCreateChannel}
              disabled={!channelName.trim()}
              className="px-4 py-2 bg-[#5865F2] hover:bg-[#4752C4] text-white text-sm font-medium rounded transition-colors disabled:opacity-50"
            >
              Create Channel
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Command palette mode
  return (
    <div className="fixed inset-0 z-[300] flex items-start justify-center pt-24 bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-lg w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[70vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-gray-100">
          <Search size={20} className="text-gray-400" />
          <input
            type="text"
            className="flex-1 text-lg bg-transparent outline-none text-gray-900 placeholder-gray-400"
            placeholder="Where would you like to go?"
            value={search}
            onChange={e => setSearch(e.target.value)}
            autoFocus
          />
          <button className="text-gray-400 hover:text-gray-600 bg-gray-100 p-1 rounded" onClick={onClose}><X size={16}/></button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {search && filteredChannels.length === 0 && filteredEmployees.length === 0 && (
            <div className="py-12 text-center text-gray-400">No results found for "{search}"</div>
          )}

          {/* Channels */}
          {filteredChannels.length > 0 && (
            <div className="mb-4">
              <div className="px-3 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">Channels</div>
              {filteredChannels.map(c => (
                <button
                  key={c.id}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-gray-100 transition-colors text-left group"
                  onClick={() => handleSelectChannel(c.id)}
                >
                  <Hash size={20} className="text-gray-400 group-hover:text-gray-600" />
                  <span className="font-medium text-gray-900">
                    {c.parent_id ? `${channels.find(p => p.id === c.parent_id)?.name} > ${c.name}` : c.name}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Users */}
          {filteredEmployees.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">People</div>
              {filteredEmployees.map(emp => {
                const status = (presence[emp.id] || 'offline') as PresenceStatus
                return (
                  <button
                    key={emp.id}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-100 transition-colors text-left"
                    onClick={() => handleSelectDm(emp.id)}
                  >
                    <div className="relative flex-shrink-0">
                      <Avatar emp={emp} size={28} />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white" style={{ background: presenceColor(status) }} />
                    </div>
                    <div className="flex-1 flex items-baseline gap-2 truncate">
                      <span className="font-medium text-gray-900">{emp.first_name} {emp.last_name}</span>
                      <span className="text-xs text-gray-400">{emp.email}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex items-center gap-4 text-sm text-gray-600">
          <button 
            className="flex items-center gap-1.5 hover:text-blue-600 hover:underline"
            onClick={() => setMode('create_channel')}
          >
            <Hash size={14} className="text-[#5865F2]" /> Create Channel
          </button>
          <span className="text-gray-300">|</span>
          <span className="text-xs text-gray-400">
            <span className="font-bold">TIP</span> — search for people and channels
          </span>
        </div>

      </div>
    </div>
  )
}
