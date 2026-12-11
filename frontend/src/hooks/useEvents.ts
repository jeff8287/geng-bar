import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createEvent, getEvents, updateEventStatus } from '../api/events'
import type { BarEvent } from '../types'

// Postgres reports a broken unique rule with this code. For parties the rule is "one open at a time".
const UNIQUE_VIOLATION = '23505'

export function useEvents() {
  return useQuery({ queryKey: ['events'], queryFn: getEvents })
}

export function useCreateEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      toast.success('Event added')
    },
    onError: () => toast.error('Failed to add the event'),
  })
}

export function useUpdateEventStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: BarEvent['status'] }) => updateEventStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['open-event-orders'] })
      // The host's own browser may hold an invitation to this party.
      queryClient.invalidateQueries({ queryKey: ['event'] })
    },
    onError: (error: { code?: string }) =>
      toast.error(
        error.code === UNIQUE_VIOLATION
          ? 'Another event is taking orders. Close it first.'
          : 'Failed to change the event status'
      ),
  })
}
