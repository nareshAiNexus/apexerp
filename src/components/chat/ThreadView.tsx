/**
 * ThreadView — the middle column in the full MessagesView.
 * Shows message history for the selected conversation + composer.
 */
import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { Send, Pencil, Check, CheckCheck, X as XIcon, Users, Settings, AtSign, PlusCircle, Smile, Mic, Bell, Search } from 'lucide-react'
import { useChat } from '../../lib/ChatContext'
import { useAuth } from '../../lib/AuthContext'
import { getChatSocket } from '../../lib/chat'
import type { ChatMessage } from '../../lib/chat'
import { GroupEditModal } from './GroupEditModal'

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
    <div style={{ width: size, height: size, background: colors[idx], fontSize: size * 0.36 }} className="rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
      {initials}
    </div>
  )
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function formatDateDivider(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
}

function renderMessageText(text: string) {
  const parts = text.split(/(@[a-zA-Z0-9_\s]+?)(?=\s@|\s|$|[.,!?])/g)
  return parts.map((part, i) => {
    if (part.startsWith('@') && part.length > 1) {
      return (
        <span
          key={i}
          className="font-semibold bg-violet-100 text-violet-700 px-1 py-0.5 rounded cursor-pointer hover:bg-violet-200"
        >
          {part}
        </span>
      )
    }
    return part
  })
}

export function ThreadView({ onShowMemberInfo }: { onShowMemberInfo?: () => void }) {
  const { user } = useAuth()
  const {
    selectedConvId, conversations, messages, employees,
    sendMessage, editMessage, loadMessages, markRead,
    typingUsers, presence, updateConversation
  } = useChat()

  const [input, setInput] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editBody, setEditBody] = useState('')
  const [showGroupEdit, setShowGroupEdit] = useState(false)
  const [showMentions, setShowMentions] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionIndex, setMentionIndex] = useState(0)
  
  const [descEdit, setDescEdit] = useState(false)
  const [descInput, setDescInput] = useState('')

  const [showEmojis, setShowEmojis] = useState(false)
  const [isRecording, setIsRecording] = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const typingTimeout = useRef<any>(null)

  const conv = conversations.find(c => c.id === selectedConvId)
  const convMessages = selectedConvId ? (messages[selectedConvId] || []) : []

  const otherMember = conv?.type === 'dm' ? conv.members?.find(m => m.id !== user?.id) : null
  const otherStatus = (presence[otherMember?.id || ''] || 'offline') as PresenceStatus

  const parentConv = conv?.parent_id ? conversations.find(c => c.id === conv.parent_id) : null
  
  const displayName = conv?.type === 'group'
    ? (conv.name || 'general')
    : (otherMember ? `${otherMember.first_name} ${otherMember.last_name}` : '…')

  const channelPath = conv?.type === 'group' 
    ? (parentConv ? `# ${parentConv.name || 'channel'} > ${displayName}` : `# ${displayName}`)
    : displayName

  const mentionCandidates = useMemo(() => {
    const list = conv?.members && conv.members.length > 0
      ? conv.members.map(m => employees.find(e => e.id === m.id) || m)
      : employees

    return list.filter(e => {
      if (e.id === user?.id) return false
      const fullName = `${e.first_name} ${e.last_name}`.toLowerCase()
      return fullName.includes(mentionQuery.toLowerCase())
    })
  }, [conv?.members, employees, mentionQuery, user?.id])

  useEffect(() => {
    if (!selectedConvId) return
    loadMessages(selectedConvId)
    setDescInput(conv?.description || '')
  }, [selectedConvId, conv?.description])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [convMessages.length])

  const tryMarkRead = useCallback(() => {
    if (!selectedConvId || convMessages.length === 0 || !user) return
    if (typeof document !== 'undefined') {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
    }
    const lastIncoming = [...convMessages].reverse().find(m => m.sender_id !== user.id)
    if (lastIncoming) {
      markRead(selectedConvId, lastIncoming.id)
    }
  }, [selectedConvId, convMessages, user, markRead])

  useEffect(() => {
    tryMarkRead()
  }, [tryMarkRead])

  useEffect(() => {
    const handleFocus = () => tryMarkRead()
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleFocus)
    return () => {
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleFocus)
    }
  }, [tryMarkRead])

  const handleSend = useCallback(() => {
    if (!input.trim() || !selectedConvId) return
    sendMessage(selectedConvId, input.trim())
    setInput('')
    setShowMentions(false)
    inputRef.current?.focus()
  }, [input, selectedConvId, sendMessage])

  const insertMention = (emp: any) => {
    const cursor = inputRef.current?.selectionStart || input.length
    const textBefore = input.slice(0, cursor)
    const textAfter = input.slice(cursor)
    const newTextBefore = textBefore.replace(/@([a-zA-Z0-9_]{0,20})$/, `@${emp.first_name} ${emp.last_name} `)
    setInput(newTextBefore + textAfter)
    setShowMentions(false)
    setTimeout(() => inputRef.current?.focus(), 10)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentions && mentionCandidates.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setMentionIndex(i => (i + 1) % mentionCandidates.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setMentionIndex(i => (i - 1 + mentionCandidates.length) % mentionCandidates.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        insertMention(mentionCandidates[mentionIndex])
        return
      }
      if (e.key === 'Escape') {
        setShowMentions(false)
        return
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value
    setInput(val)

    const cursor = e.target.selectionStart
    const textBefore = val.slice(0, cursor)
    const match = textBefore.match(/@([a-zA-Z0-9_]{0,20})$/)
    if (match) {
      setMentionQuery(match[1])
      setShowMentions(true)
      setMentionIndex(0)
    } else {
      setShowMentions(false)
    }

    if (!selectedConvId || !user) return
    const socket = getChatSocket(user.id)
    socket.emit('typing:start', { conversationId: selectedConvId })
    clearTimeout(typingTimeout.current)
    typingTimeout.current = setTimeout(() => {
      socket.emit('typing:stop', { conversationId: selectedConvId })
    }, 2000)
  }

  const startEdit = (msg: ChatMessage) => { setEditingId(msg.id); setEditBody(msg.body) }
  const commitEdit = () => {
    if (!editingId || !editBody.trim()) return
    editMessage(editingId, editBody.trim())
    setEditingId(null); setEditBody('')
  }
  const cancelEdit = () => { setEditingId(null); setEditBody('') }

  const handleDescSave = async () => {
    if (selectedConvId) {
      await updateConversation(selectedConvId, { description: descInput } as any) // Need any because chat.ts types might not be perfectly aligned with update function yet
    }
    setDescEdit(false)
  }

  const startRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.")
      return
    }
    if (isRecording) return // prevent double start
    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.onstart = () => setIsRecording(true)
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript
      setInput(prev => prev + (prev ? ' ' : '') + transcript)
      setIsRecording(false)
    }
    recognition.onerror = () => setIsRecording(false)
    recognition.onend = () => setIsRecording(false)
    recognition.start()
  }

  const typingInConv = (typingUsers[selectedConvId || ''] || [])
    .filter(id => id !== user?.id)
    .map(id => employees.find(e => e.id === id)?.first_name || 'Someone')

  type MsgGroup = { date: string; items: ChatMessage[] }
  const grouped = convMessages.reduce<MsgGroup[]>((acc, msg) => {
    const date = new Date(msg.created_at).toDateString()
    const last = acc[acc.length - 1]
    if (last && last.date === date) { last.items.push(msg) }
    else acc.push({ date, items: [msg] })
    return acc
  }, [])

  if (!selectedConvId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 bg-white">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-gray-50 border">
          <Users size={24} className="text-gray-400" />
        </div>
        <p className="text-sm text-gray-500">Select a channel or message to start chatting</p>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full bg-white">
      {/* Thread Header */}
      <div className="h-12 border-b flex items-center justify-between px-4 flex-shrink-0 bg-white" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-bold text-sm text-gray-900 truncate flex items-center gap-2">
            {conv?.type === 'group' ? (
              <span className="flex items-center gap-1.5">
                <span className="text-green-500 font-black">#</span> 
                {conv?.parent_id ? `${parentConv?.name} > ${conv.name}` : conv.name}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Avatar emp={otherMember} size={24} />
                  <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full border-2 border-white" style={{ background: presenceColor(otherStatus) }} />
                </div>
                <span>{displayName}</span>
              </div>
            )}
          </h2>
          
          <div className="h-4 w-px bg-gray-300 mx-1"></div>
          
          {descEdit ? (
            <input 
              autoFocus
              className="text-xs text-gray-600 bg-gray-50 px-2 py-0.5 rounded outline-none border border-gray-200"
              value={descInput}
              onChange={e => setDescInput(e.target.value)}
              onBlur={handleDescSave}
              onKeyDown={e => e.key === 'Enter' && handleDescSave()}
              placeholder="Add a description"
            />
          ) : (
            <span 
              className="text-xs text-gray-400 cursor-pointer hover:text-gray-600 truncate max-w-sm"
              onClick={() => setDescEdit(true)}
            >
              {conv?.description || 'Add a description'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-gray-400">
          <Bell size={16} className="cursor-pointer hover:text-gray-600" />
          <Users size={16} className="cursor-pointer hover:text-gray-600" onClick={onShowMemberInfo} />
          <Search size={16} className="cursor-pointer hover:text-gray-600" />
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-1 min-h-0 bg-white">
        {convMessages.length === 0 && (
          <div className="mt-auto mb-4">
            <h1 className="text-3xl font-bold mb-2">Welcome to {channelPath}!</h1>
            <p className="text-gray-500 text-sm">This is the start of the {channelPath} channel.</p>
          </div>
        )}

        {grouped.map(({ date, items }) => (
          <div key={date}>
            <div className="flex items-center gap-3 mt-4 mb-2">
              <div className="flex-1 border-t border-gray-200" />
              <span className="text-[10px] font-bold px-2 text-gray-400">{formatDateDivider(items[0].created_at)}</span>
              <div className="flex-1 border-t border-gray-200" />
            </div>

            {items.map((msg, idx) => {
              const prevMsg = idx > 0 ? items[idx - 1] : null
              const showSenderHeader = !prevMsg || prevMsg.sender_id !== msg.sender_id || (new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime() > 300000)
              const sender = employees.find(e => e.id === msg.sender_id)
              const isEditing = editingId === msg.id

              return (
                <div key={msg.id} className={`flex gap-3 group/msg ${showSenderHeader ? 'mt-3' : 'mt-0.5'} hover:bg-gray-50/50 -mx-4 px-4 py-0.5`}>
                  <div className="w-10 flex-shrink-0 flex justify-center">
                    {showSenderHeader ? (
                      <Avatar emp={sender || { first_name: msg.first_name, last_name: msg.last_name, avatar_url: msg.avatar_url }} size={40} />
                    ) : (
                      <div className="w-10 opacity-0 group-hover/msg:opacity-100 text-[9px] text-gray-400 text-center pt-1.5">
                        {formatTime(msg.created_at)}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-start min-w-0 w-full">
                    {showSenderHeader && (
                      <div className="flex items-baseline gap-2 mb-0.5">
                        <span className="text-[15px] font-medium text-gray-900 hover:underline cursor-pointer">
                          {msg.first_name || sender?.first_name} {msg.last_name || sender?.last_name}
                        </span>
                        <span className="text-xs text-gray-400">
                          {formatTime(msg.created_at)}
                        </span>
                      </div>
                    )}

                    {isEditing ? (
                      <div className="flex flex-col gap-1.5 w-full mt-1">
                        <textarea
                          className="text-sm px-3 py-2 rounded border resize-none outline-none focus:ring-1 focus:ring-blue-500 bg-gray-50"
                          style={{ minHeight: 44 }}
                          value={editBody}
                          onChange={e => setEditBody(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEdit() }
                            if (e.key === 'Escape') cancelEdit()
                          }}
                          autoFocus
                        />
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <span>escape to <span className="text-blue-500 cursor-pointer hover:underline" onClick={cancelEdit}>cancel</span></span>
                          <span>•</span>
                          <span>enter to <span className="text-blue-500 cursor-pointer hover:underline" onClick={commitEdit}>save</span></span>
                        </div>
                      </div>
                    ) : (
                      <div className="group/bubble relative w-full pr-12">
                        <p className="text-[15px] text-gray-800 break-words whitespace-pre-wrap leading-relaxed">
                          {renderMessageText(msg.body)}
                          {msg.edited_at && <span className="text-[10px] text-gray-400 ml-2">(edited)</span>}
                        </p>
                        
                        {/* Edit button */}
                        {msg.sender_id === user?.id && (
                          <div className="absolute -top-3 right-0 opacity-0 group-hover/msg:opacity-100 bg-white border border-gray-200 rounded shadow-sm flex items-center p-0.5">
                            <button
                              className="p-1 rounded hover:bg-gray-100 text-gray-500"
                              onClick={() => startEdit(msg)}
                              title="Edit message"
                            >
                              <Pencil size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}

        {typingInConv.length > 0 && (
          <div className="flex items-center gap-2 mt-2 text-sm font-medium text-gray-500">
            <span className="flex gap-0.5">
              <span className="animate-bounce" style={{ animationDelay: '0ms' }}>•</span>
              <span className="animate-bounce" style={{ animationDelay: '100ms' }}>•</span>
              <span className="animate-bounce" style={{ animationDelay: '200ms' }}>•</span>
            </span>
            {typingInConv.join(', ')} {typingInConv.length === 1 ? 'is' : 'are'} typing…
          </div>
        )}
        <div ref={bottomRef} className="h-4" />
      </div>

      {/* Composer */}
      <div className="px-4 pb-6 pt-1 bg-white relative shrink-0">
        {showMentions && mentionCandidates.length > 0 && (
          <div className="absolute bottom-full mb-2 left-4 w-64 max-h-48 overflow-y-auto rounded shadow-xl border border-gray-200 bg-white py-1 z-30">
            {mentionCandidates.map((emp, i) => (
              <div
                key={emp.id}
                onClick={() => insertMention(emp)}
                className={`flex items-center gap-2 px-3 py-1.5 cursor-pointer text-sm transition-colors ${
                  i === mentionIndex ? 'bg-gray-100' : 'hover:bg-gray-50'
                }`}
              >
                <Avatar emp={emp} size={20} />
                <span className="font-medium">{emp.first_name} {emp.last_name}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-start gap-2 bg-gray-100 rounded-lg px-3 py-2.5 focus-within:ring-2 ring-blue-500/50">
          <button className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-200 mt-0.5">
            <PlusCircle size={20} />
          </button>
          
          <textarea
            ref={inputRef}
            className="flex-1 resize-none text-[15px] bg-transparent outline-none py-1 text-gray-800 placeholder-gray-500"
            style={{ minHeight: 24, maxHeight: 120 }}
            placeholder={`Message ${conv?.type === 'group' ? channelPath : displayName}`}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            rows={1}
          />

          <div className="flex items-center gap-1 mt-0.5 relative">
            {showEmojis && (
              <div className="absolute bottom-full right-0 mb-2 w-48 bg-white border border-gray-200 rounded-lg shadow-xl p-2 grid grid-cols-5 gap-1 z-50">
                {['😀','😂','🥰','😎','🤔','👍','👎','👏','🔥','🎉','❤️','✨','👀','🙌','💡'].map(e => (
                  <button 
                    key={e} 
                    onClick={() => { setInput(p => p + e); setShowEmojis(false); setTimeout(() => inputRef.current?.focus(), 10) }} 
                    className="text-xl hover:bg-gray-100 p-1 rounded"
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
            <button 
              onClick={() => setShowEmojis(!showEmojis)}
              className="p-1 text-gray-400 hover:text-gray-600 rounded"
            >
              <Smile size={20} />
            </button>
            <button 
              onClick={startRecording}
              className={`p-1 rounded transition-colors ${isRecording ? 'text-red-500 bg-red-50 animate-pulse' : 'text-gray-400 hover:text-gray-600'}`}
              title={isRecording ? 'Listening...' : 'Voice input'}
            >
              <Mic size={20} />
            </button>
          </div>
        </div>
      </div>

      {showGroupEdit && conv?.type === 'group' && (
        <GroupEditModal
          conversation={conv}
          onClose={() => setShowGroupEdit(false)}
        />
      )}
    </div>
  )
}
