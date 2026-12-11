import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createOrder, getEventOrders, getOpenEventOrders, updateOrderStatus, type NewOrder } from '../api/events'
import type { OrderStatus } from '../types'

// Queues change while people watch them, so both are read again every few seconds.
const QUEUE_REFETCH_INTERVAL = 5_000

// The order queue of the guest's party. Pass null while there is no party to read.
export function useEventOrders(invitationCode: string | null) {
  return useQuery({
    queryKey: ['event-orders', invitationCode],
    queryFn: () => getEventOrders(invitationCode!),
    enabled: !!invitationCode,
    refetchInterval: QUEUE_REFETCH_INTERVAL,
  })
}

export function useCreateOrder(invitationCode: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ order, turnstileToken }: { order: NewOrder; turnstileToken: string }) =>
      createOrder(invitationCode, order, turnstileToken),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['event-orders'] }),
  })
}

// The host's queue: the open party and its orders with notes.
export function useOpenEventOrders() {
  return useQuery({
    queryKey: ['open-event-orders'],
    queryFn: getOpenEventOrders,
    refetchInterval: QUEUE_REFETCH_INTERVAL,
  })
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => updateOrderStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['open-event-orders'] }),
    onError: () => toast.error('Failed to update the order'),
  })
}
