import React, { createContext, useContext, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getEvent } from '../api/events'
import type { BarEvent } from '../types'

const STORAGE_KEY = 'event-code'

interface EventContextValue {
  // The code from the guest's invitation link, or null when the guest never opened one.
  invitationCode: string | null
  // The party the code belongs to while it is planned or open. Null otherwise.
  event: BarEvent | null
  // The party the code belongs to, whatever its status. Null without a code or for an unknown code.
  invitedEvent: BarEvent | null
}

const EventContext = createContext<EventContextValue | null>(null)

// A guest arrives through an invitation link (…/geng-bar/?event=<code>). The code is kept in this
// browser, so the party stays with the guest as they move around the app and when they come back.
function readInvitationCode(): string | null {
  const codeInLink = new URLSearchParams(window.location.search).get('event')
  if (codeInLink) localStorage.setItem(STORAGE_KEY, codeInLink)
  return localStorage.getItem(STORAGE_KEY)
}

export function EventProvider({ children }: { children: React.ReactNode }) {
  const [invitationCode] = useState(readInvitationCode)
  const { data } = useQuery({
    queryKey: ['event', invitationCode],
    queryFn: () => getEvent(invitationCode!),
    enabled: !!invitationCode,
    // The host opens and closes the party while guests have the app open.
    refetchInterval: 30_000,
  })
  const invitedEvent = data ?? null
  // A closed party is over for guests, the same as having no party.
  const event = invitedEvent && invitedEvent.status !== 'closed' ? invitedEvent : null

  return <EventContext.Provider value={{ invitationCode, event, invitedEvent }}>{children}</EventContext.Provider>
}

export function useBarEvent(): EventContextValue {
  const ctx = useContext(EventContext)
  if (!ctx) throw new Error('useBarEvent must be used within EventProvider')
  return ctx
}
