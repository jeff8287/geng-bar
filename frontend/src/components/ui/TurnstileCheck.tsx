import { useEffect, useRef } from 'react'
import { useTheme } from '../../contexts/ThemeContext'

// Public site key of the Cloudflare Turnstile widget "beer-tastings" (hostname jeff8287.github.io), which
// this app shares with the beer site. Its secret is the Supabase function secret TURNSTILE_SECRET_KEY.
const TURNSTILE_SITE_KEY = '0x4AAAAAAGedEeRWuZrASnHu'
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

declare global {
  interface Window {
    turnstile?: {
      render(
        container: HTMLElement,
        options: {
          sitekey: string
          action: string
          theme: 'dark' | 'light'
          size: 'flexible'
          callback: (token: string) => void
          'expired-callback': () => void
        },
      ): string
      remove(widgetId: string): void
    }
  }
}

let turnstileScript: Promise<void> | undefined

// Adds Cloudflare's Turnstile script to the page once, however many forms ask for it.
function loadTurnstile(): Promise<void> {
  turnstileScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('The Turnstile script did not load'))
    document.head.appendChild(script)
  })
  return turnstileScript
}

interface TurnstileCheckProps {
  // Names the form the check belongs to. The Edge Function accepts a token only with the action it expects.
  action: string
  // Receives the token when the check passes and an empty string when the token expires.
  onToken: (token: string) => void
}

// Shows Cloudflare's human check. A token works for one submission, so a form that has to send again
// mounts a new check (for example by changing this component's key).
export default function TurnstileCheck({ action, onToken }: TurnstileCheckProps) {
  const container = useRef<HTMLDivElement>(null)
  const { theme } = useTheme()

  useEffect(() => {
    let widgetId: string | undefined
    let unmounted = false
    loadTurnstile()
      .then(() => {
        if (unmounted || !container.current) return
        widgetId = window.turnstile!.render(container.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          theme,
          size: 'flexible',
          callback: onToken,
          'expired-callback': () => onToken(''),
        })
      })
      // Without the script there is no token, and the form tells the guest the check is not done.
      .catch(() => onToken(''))
    return () => {
      unmounted = true
      if (widgetId) window.turnstile?.remove(widgetId)
    }
  }, [action, onToken, theme])

  return <div ref={container} />
}
