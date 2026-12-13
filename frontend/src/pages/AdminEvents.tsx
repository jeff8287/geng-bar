import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { QRCodeSVG } from 'qrcode.react'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import { useCreateEvent, useDeleteEvent, useEvents, useUpdateEventDetails, useUpdateEventStatus } from '../hooks/useEvents'
import { today } from '../utils/today'
import type { BarEvent, HostBarEvent } from '../types'

const STATUSES: { value: BarEvent['status']; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'open', label: 'Taking orders' },
  { value: 'closed', label: 'Closed' },
]

// The link the host sends to guests. Opening it ties the guest's browser to the party.
function invitationLink(event: HostBarEvent): string {
  return window.location.origin + import.meta.env.BASE_URL + '?event=' + event.code
}

function EventCard({ event }: { event: HostBarEvent }) {
  const navigate = useNavigate()
  const updateStatus = useUpdateEventStatus()
  const updateDetails = useUpdateEventDetails()
  const deleteEvent = useDeleteEvent()
  const [showQr, setShowQr] = useState(false)
  // The name and date being typed while the host edits them. Null when the host is not editing.
  const [draft, setDraft] = useState<{ name: string; held_on: string } | null>(null)
  const link = invitationLink(event)

  async function copyLink() {
    await navigator.clipboard.writeText(link)
    toast.success('Invitation link copied')
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    updateDetails.mutate(
      { id: event.id, fields: { name: draft.name.trim(), held_on: draft.held_on } },
      { onSuccess: () => setDraft(null) }
    )
  }

  function handleDelete() {
    const confirmed = window.confirm(
      'Delete "' + event.name + '"? Its orders and guest preferences are deleted too. ' +
        'Reviews stay on the menu without the event. The invitation link stops working.'
    )
    if (confirmed) deleteEvent.mutate(event.id)
  }

  return (
    <div className="card p-4 space-y-3">
      {draft ? (
        <form onSubmit={handleSave} className="space-y-2">
          <input
            type="text"
            aria-label="Event name"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            maxLength={80}
            className="input-field text-sm"
            required
            autoFocus
          />
          <input
            type="date"
            aria-label="Date"
            value={draft.held_on}
            onChange={(e) => setDraft({ ...draft, held_on: e.target.value })}
            className="input-field text-sm"
            required
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setDraft(null)} className="flex-1 btn-ghost border border-bar-border py-2 text-xs">
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateDetails.isPending || !draft.name.trim()}
              className="flex-1 btn-gold py-2 text-xs"
            >
              {updateDetails.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-white font-medium">{event.name}</p>
            <p className="text-gray-500 text-xs">{event.held_on}</p>
          </div>
          <div className="flex gap-1 shrink-0">
            <button
              onClick={() => setDraft({ name: event.name, held_on: event.held_on })}
              className="text-gray-500 hover:text-bar-gold transition-colors text-sm p-1"
              title="Edit"
            >
              ✏️
            </button>
            <button
              onClick={handleDelete}
              disabled={deleteEvent.isPending}
              className="text-gray-500 hover:text-red-400 transition-colors text-sm p-1"
              title="Delete"
            >
              🗑
            </button>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        {STATUSES.map((status) => {
          const current = status.value === event.status
          return (
            <button
              key={status.value}
              aria-pressed={current}
              disabled={current || updateStatus.isPending}
              onClick={() => updateStatus.mutate({ id: event.id, status: status.value })}
              className={
                'flex-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors ' +
                (current
                  ? 'bg-bar-gold text-bar-bg border-bar-gold'
                  : 'border-bar-border text-gray-400 hover:text-bar-gold')
              }
            >
              {status.label}
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <input type="text" readOnly value={link} aria-label="Invitation link" className="input-field py-2 text-xs flex-1" />
        <button onClick={copyLink} className="btn-outline py-2 text-xs shrink-0">
          Copy
        </button>
        <button onClick={() => setShowQr(!showQr)} className="btn-outline py-2 text-xs shrink-0">
          QR
        </button>
      </div>
      {showQr && (
        // A white frame keeps the code readable for phone cameras on the dark theme.
        <div className="bg-white p-4 rounded-lg w-fit mx-auto">
          <QRCodeSVG value={link} size={200} />
        </div>
      )}
      <div className="flex gap-2">
        <button
          onClick={() => navigate('/admin/events/' + event.id + '/preferences')}
          className="flex-1 btn-ghost border border-bar-border py-2 text-xs"
        >
          Guest preferences →
        </button>
        <button
          onClick={() => navigate('/admin/events/' + event.id + '/reviews')}
          className="flex-1 btn-ghost border border-bar-border py-2 text-xs"
        >
          Reviews →
        </button>
        <button
          onClick={() => navigate('/admin/events/' + event.id + '/summary')}
          className="flex-1 btn-ghost border border-bar-border py-2 text-xs"
        >
          Summary →
        </button>
      </div>
    </div>
  )
}

// Where the host adds parties, opens and closes them for orders, and gets their invitation links.
export default function AdminEvents() {
  const { data: events = [], isLoading } = useEvents()
  const createEvent = useCreateEvent()
  const [name, setName] = useState('')
  const [heldOn, setHeldOn] = useState(today)

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    createEvent.mutate({ name: name.trim(), held_on: heldOn }, { onSuccess: () => setName('') })
  }

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack backTo="/admin" title="Events" />
      <main className="flex-1 pb-24 p-4 max-w-2xl mx-auto w-full space-y-6">
        <form onSubmit={handleCreate} className="card p-4 space-y-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Event name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Year-end party"
              maxLength={80}
              className="input-field text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Date *</label>
            <input
              type="date"
              value={heldOn}
              onChange={(e) => setHeldOn(e.target.value)}
              className="input-field text-sm"
              required
            />
          </div>
          <button type="submit" disabled={createEvent.isPending || !name.trim()} className="w-full btn-gold py-2 text-sm">
            {createEvent.isPending ? 'Adding...' : 'Add Event'}
          </button>
        </form>

        {isLoading && <div className="p-8 text-center text-gray-500 animate-pulse">Loading...</div>}
        {!isLoading && events.length === 0 && (
          <p className="text-center text-gray-500 text-sm py-8">No events yet.</p>
        )}
        <div className="space-y-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </main>
      <MobileNav />
    </div>
  )
}
