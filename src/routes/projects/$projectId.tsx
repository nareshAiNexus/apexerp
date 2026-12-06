import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../lib/AuthContext'
import { dbQuery } from '../../lib/dbClient'
import { KanbanBoard } from '../../components/KanbanBoard'

export const Route = createFileRoute('/projects/$projectId')({
  component: ProjectKanbanPage,
})

function ProjectKanbanPage() {
  const { projectId } = Route.useParams()
  const { user } = useAuth()
  const qc = useQueryClient()
  
  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => {
      const rows = await dbQuery('SELECT * FROM projects WHERE id = $1', [projectId])
      return rows[0]
    }
  })

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-avatars'],
    queryFn: () => dbQuery("SELECT id, first_name, last_name, avatar_url FROM employees")
  })

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['project-tasks', projectId],
    queryFn: () => dbQuery(`
      SELECT id, title, description, due_date::text as due_date, due_time, is_completed, status, assignees, position 
      FROM tasks 
      WHERE project_id = $1
    `, [projectId]),
    enabled: !!projectId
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
    qc.invalidateQueries({ queryKey: ['project-tasks', projectId] })
  }

  return (
    <KanbanBoard
      title={project?.name || 'Project Tasks'}
      subtitle="Project Task Management"
      tasks={tasks || []}
      employees={employees}
      isLoading={isLoading}
      projectId={projectId}
      user={user}
      onChangeStatus={changeStatus}
      onRefresh={() => qc.invalidateQueries({ queryKey: ['project-tasks', projectId] })}
    />
  )
}
