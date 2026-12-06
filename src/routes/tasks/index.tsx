import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../lib/AuthContext'
import { dbQuery } from '../../lib/dbClient'
import { KanbanBoard } from '../../components/KanbanBoard'

export const Route = createFileRoute('/tasks/')({
  component: TasksPage,
})

function TasksPage() {
  const { user } = useAuth()
  const qc = useQueryClient()

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-avatars'],
    queryFn: () => dbQuery("SELECT id, first_name, last_name, avatar_url FROM employees")
  })

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['all-user-tasks-kanban', user?.id],
    queryFn: () => dbQuery(`
      SELECT id, title, description, due_date::text as due_date, due_time, is_completed, status, assignees, position, priority, color
      FROM tasks 
      WHERE employee_id = $1 OR $1 = ANY(assignees)
    `, [user?.id]),
    enabled: !!user?.id
  })

  const changeStatus = async (id: string | string[], newStatus: string, newPosition?: number | number[]) => {
    if (Array.isArray(id) && Array.isArray(newPosition)) {
      for (let i = 0; i < id.length; i++) {
        await fetch('/api/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: 'UPDATE tasks SET status = $1, is_completed = $2, position = $3 WHERE id = $4',
            values: [newStatus, newStatus === 'done', newPosition[i], id[i]]
          })
        })
      }
    } else if (typeof id === 'string' && typeof newPosition === 'number') {
      await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'UPDATE tasks SET status = $1, is_completed = $2, position = $3 WHERE id = $4',
          values: [newStatus, newStatus === 'done', newPosition, id]
        })
      })
    } else if (typeof id === 'string') {
      await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'UPDATE tasks SET status = $1, is_completed = $2 WHERE id = $3',
          values: [newStatus, newStatus === 'done', id]
        })
      })
    }
    
    qc.invalidateQueries({ queryKey: ['all-user-tasks-kanban', user?.id] })
    qc.invalidateQueries({ queryKey: ['user-tasks'] })
    qc.invalidateQueries({ queryKey: ['due-tasks'] })
  }

  return (
    <KanbanBoard
      title="Task Board"
      subtitle="Manage your projects and tasks"
      tasks={tasks || []}
      employees={employees}
      isLoading={isLoading}
      user={user}
      onChangeStatus={changeStatus}
      onRefresh={() => qc.invalidateQueries({ queryKey: ['all-user-tasks-kanban', user?.id] })}
    />
  )
}
