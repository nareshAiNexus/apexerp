/**
 * ConversationList — left column of the full MessagesView.
 * Shows nested channels + direct messages with unread badges.
 * Applied Discord/Slack purple theme.
 */
import { useState } from 'react'
import { Search, Plus, Bell, Hash, Settings, Star } from 'lucide-react'
import { useChat } from '../../lib/ChatContext'
import { useAuth } from '../../lib/AuthContext'
import { NewConversationDialog } from './NewConversationDialog'
import type { Conversation } from '../../lib/chat'

type PresenceStatus = 'online' | 'on_leave' | 'offline'

function presenceColor(s: PresenceStatus) {
  return s === 'online' ? '#22c55e' : s === 'on_leave' ? '#f59e0b' : '#9ca3af'
}

function Avatar({ emp, size = 36 }: { emp: any; size?: number }) {
  const initials = `${emp?.first_name?.[0] || ''}${emp?.last_name?.[0] || ''}`.toUpperCase()
  const colors = ['#7c3aed', '#2563eb', '#0891b2', '#059669', '#d97706', '#dc2626', '#db2777']
  const idx = (emp?.first_name?.charCodeAt(0) || 0) % colors.length
  if (emp?.avatar_url) {
    return <img src={emp.avatar_url} alt={initials} style={{ width: size, height: size }} className="rounded-full object-cover flex-shrink-0" />
  }
  return (
    <div style={{ width: size, height: size, background: colors[idx], fontSize: size * 0.36 }} className="rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
      {initials}
    </div>
  )
}

function timeAgo(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const mins = Math.floor(diff / 60000)
  const hrs = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  if (hrs < 24) return `${hrs}h`
  if (days < 7) return d.toLocaleDateString([], { weekday: 'short' })
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function ConversationList() {
  const { user } = useAuth()
  const {
    conversations, selectedConvId, setSelectedConvId, loadMessages, employees, presence,
    notificationPermission, enableNotifications, sendTestNotification,
  } = useChat()
  const [search, setSearch] = useState('')
  const [showNewDialog, setShowNewDialog] = useState(false)

  // Top level groups/channels (parent_id is null)
  const topChannels = conversations.filter(c => c.type === 'group' && !c.parent_id)

  // DMs
  const dms = conversations.filter(c => c.type === 'dm')

  const handleSelect = async (id: string) => {
    setSelectedConvId(id)
    await loadMessages(id)
  }

  // Recursive renderer for channels
  const renderChannel = (conv: Conversation, level = 0) => {
    const isActive = selectedConvId === conv.id
    const children = conversations.filter(c => c.parent_id === conv.id)
    const hasUnread = Number(conv.unread_count) > 0
    const paddingLeft = 12 + (level * 16)

    return (
      <div key={conv.id}>
        <button
          className="w-full flex items-center gap-2 py-1.5 transition-colors text-left"
          style={{
            paddingLeft,
            paddingRight: 12,
            background: isActive ? '#f3f4f6' : 'transparent', // very light gray when active to stand out from white
          }}
          onClick={() => handleSelect(conv.id)}
          onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = '#f9fafb' }}
          onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent' }}
        >
          <Hash size={16} className={hasUnread ? "text-gray-900" : "text-gray-400"} />

          <div className="flex-1 min-w-0">
            <span
              className="text-sm truncate"
              style={{
                color: hasUnread ? '#111827' : '#4b5563',
                fontWeight: hasUnread ? 600 : 500
              }}
            >
              {conv.name || 'Channel'}
            </span>
          </div>

          {hasUnread && (
            <span className="flex-shrink-0 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white bg-gray-900 flex items-center justify-center">
              {Number(conv.unread_count)}
            </span>
          )}
        </button>

        {/* Render nested channels */}
        {children.map(child => renderChannel(child, level + 1))}
      </div>
    )
  }

  const renderDmRow = (conv: Conversation) => {
    const isActive = selectedConvId === conv.id
    const otherMember = conv.members?.find(m => m.id !== user?.id)
    const otherEmp = employees.find(e => e.id === otherMember?.id)
    const status = (presence[otherMember?.id || ''] || 'offline') as PresenceStatus
    const hasUnread = Number(conv.unread_count) > 0

    const displayName = otherMember ? `${otherMember.first_name} ${otherMember.last_name}` : '…'

    return (
      <button
        key={conv.id}
        className="w-full flex items-center gap-3 px-3 py-1.5 transition-colors text-left"
        style={{ background: isActive ? '#f3f4f6' : 'transparent' }}
        onClick={() => handleSelect(conv.id)}
        onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = '#f9fafb' }}
        onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent' }}
      >
        <div className="relative flex-shrink-0">
          <Avatar emp={otherEmp || otherMember} size={28} />
          <span
            className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white"
            style={{ background: presenceColor(status) }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <span
            className="text-sm truncate"
            style={{
              color: hasUnread ? '#111827' : '#4b5563',
              fontWeight: hasUnread ? 600 : 500
            }}
          >
            {displayName}
          </span>
        </div>
        {hasUnread && (
          <span className="flex-shrink-0 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white bg-gray-900 flex items-center justify-center">
            {Number(conv.unread_count)}
          </span>
        )}
      </button>
    )
  }

  // Filter based on search
  const filteredChannels = topChannels.filter(c => !search || c.name?.toLowerCase().includes(search.toLowerCase()))
  const filteredDms = dms.filter(c => {
    if (!search) return true
    const other = c.members?.find(m => m.id !== user?.id)
    const name = other ? `${other.first_name} ${other.last_name}` : ''
    return name.toLowerCase().includes(search.toLowerCase())
  })

  return (
    <div
      className="flex flex-col border-r h-full bg-white relative z-10"
      style={{ width: 256, borderColor: 'var(--border)', flexShrink: 0 }}
    >
      {/* Top Banner - Purple Discord-like Header */}
      <div className="h-12 w-full flex items-center justify-between px-4 text-white shrink-0 shadow-sm z-10 relative" style={{ background: '#5865F2' }}>
        <h1 className="font-bold text-sm">Discuss</h1>
        <div className="flex gap-2 text-white/80">
          <Bell size={16} className="cursor-pointer hover:text-white" onClick={notificationPermission === 'granted' ? sendTestNotification : enableNotifications} />
          <Settings size={16} className="cursor-pointer hover:text-white" />
        </div>
      </div>

      <div className="px-3 py-3 border-b border-gray-100 flex-shrink-0">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-gray-100/80">
          <Search size={14} className="text-gray-400 flex-shrink-0" />
          <input
            type="text"
            className="flex-1 text-xs bg-transparent outline-none text-gray-700"
            placeholder="Search conversations..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {/* Starred section placeholder */}
        <div className="px-4 py-1.5 flex items-center gap-2 text-gray-500 mb-2">
          <Star size={14} />
          <span className="text-[11px] font-semibold uppercase tracking-wider">Starred messages</span>
        </div>

        {/* Channels */}
        <div className="mt-4 mb-1 px-4 flex items-center justify-between group">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
            <span className="text-gray-300">v</span> Channels
          </span>
          <button onClick={() => setShowNewDialog(true)} className="text-gray-400 hover:text-gray-600 opacity-0 group-hover:opacity-100">
            <Plus size={14} />
          </button>
        </div>

        <div className="mb-4">
          {filteredChannels.length === 0 ? (
            <div className="px-8 text-xs text-gray-400">No channels</div>
          ) : (
            filteredChannels.map(c => renderChannel(c))
          )}
        </div>

        {/* Direct Messages */}
        <div className="mt-4 mb-1 px-4 flex items-center justify-between group">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
            <span className="text-gray-300">v</span> Direct Messages
          </span>
          <button onClick={() => setShowNewDialog(true)} className="text-gray-400 hover:text-gray-600 opacity-0 group-hover:opacity-100">
            <Plus size={14} />
          </button>
        </div>

        <div>
          {filteredDms.length === 0 ? (
            <div className="px-8 text-xs text-gray-400">No direct messages</div>
          ) : (
            filteredDms.map(renderDmRow)
          )}
        </div>
      </div>

      {showNewDialog && <NewConversationDialog onClose={() => setShowNewDialog(false)} />}
    </div>
  )
}
