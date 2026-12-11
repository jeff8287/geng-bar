import { useQuery, useMutation } from '@tanstack/react-query'
import { createPreference, getPreferences, type NewPreference } from '../api/preferences'

export function useCreatePreference(invitationCode: string) {
  return useMutation({
    mutationFn: ({ preference, turnstileToken }: { preference: NewPreference; turnstileToken: string }) =>
      createPreference(invitationCode, preference, turnstileToken),
  })
}

// The answers for the host's party. Pass undefined until the party's code is known.
export function usePreferences(eventCode: string | undefined) {
  return useQuery({
    queryKey: ['preferences', eventCode],
    queryFn: () => getPreferences(eventCode!),
    enabled: !!eventCode,
  })
}
