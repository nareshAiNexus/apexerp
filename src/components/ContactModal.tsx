import { X, Mail, Phone, Briefcase, MapPin } from 'lucide-react'
import type { Employee } from '../lib/types'

type ContactModalProps = {
  employee: Employee | null
  onClose: () => void
}

export function ContactModal({ employee, onClose }: ContactModalProps) {
  if (!employee) return null

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 fade-in">
      <div
        className="w-full max-w-md bg-white rounded-xl shadow-lg border overflow-hidden relative slide-up"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between p-4 border-b bg-gray-50/50" style={{ borderColor: 'var(--border)' }}>
          <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Contact Details</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded text-gray-500">
            <X size={16} />
          </button>
        </div>

        <div className="p-6">
          <div className="flex items-start gap-4 mb-6">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-semibold text-white shrink-0"
              style={{ background: '#1a1a1a' }}
            >
              {employee.avatar_url ? (
                <img src={employee.avatar_url} alt="Avatar" className="w-full h-full rounded-full object-cover" />
              ) : (
                `${employee.first_name[0]}${employee.last_name[0]}`
              )}
            </div>
            <div>
              <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                {employee.first_name} {employee.last_name}
              </h3>
              <p className="text-sm mt-0.5 font-medium text-purple-600">
                {employee.role || 'Employee'}
              </p>
              <p className="text-xs mt-0.5 text-gray-500">
                {employee.department || 'No department'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3 text-sm text-gray-600">
              <Mail size={16} className="text-gray-400" />
              <span>{employee.email || 'No email provided'}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-gray-600">
              <Phone size={16} className="text-gray-400" />
              <span>{employee.phone || 'No phone provided'}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-gray-600">
              <MapPin size={16} className="text-gray-400" />
              <span>{employee.address || 'No address provided'}</span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50 flex justify-end" style={{ borderColor: 'var(--border)' }}>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm font-medium border bg-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
