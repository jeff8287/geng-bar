import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  cancelOrder, createOrder, getEventOrders, getHostEventOrders, getOpenEventOrders, updateOrderStatus, type NewOrder,
} from '../api/events'
import { sendOrderReadyNotice } from '../api/orderPush'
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

// Cancels an order the guest placed in this browser.
export function useCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, cancelKey }: { orderId: string; cancelKey: string }) => cancelOrder(orderId, cancelKey),
    // Also after a failure: the order may have moved on since the queue was read.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['event-orders'] }),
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

// Every order of one of the host's parties. Pass undefined until the party's code is known.
export function useHostEventOrders(eventCode: string | undefined) {
  return useQuery({
    queryKey: ['host-event-orders', eventCode],
    queryFn: () => getHostEventOrders(eventCode!),
    enabled: !!eventCode,
  })
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => updateOrderStatus(id, status),
    // A guest who asked for it hears that the drink is ready also with the app closed. Without the
    // notification the guest still sees the notice while the app is open, so a failure is left alone.
    onSuccess: (_, { id, status }) => {
      if (status === 'done') sendOrderReadyNotice(id).catch(() => undefined)
    },
    // Also after a failure: the guest may have cancelled the order since the queue was read.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['open-event-orders'] }),
    onError: () => toast.error('Could not update the order. It may have been cancelled.'),
  })
}
