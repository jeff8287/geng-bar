import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { supabase } from '../api/supabase'
import type { User } from '../types'

interface AuthContextValue {
  user: User | null
  isAdmin: boolean
  isAuthenticated: boolean
  login: (user: User) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

// The guest or host who entered the bar in this browser. Guests have only a nickname. The host also has
// a Supabase session, which the Supabase client keeps and renews on its own.
function readStoredUser(): User | null {
  try {
    const stored = localStorage.getItem('user')
    return stored ? (JSON.parse(stored) as User) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(readStoredUser)

  const login = useCallback((newUser: User) => {
    localStorage.setItem('user', JSON.stringify(newUser))
    setUser(newUser)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('user')
    setUser(null)
    // Ends the host's Supabase session. Guests have none, and then this changes nothing.
    supabase.auth.signOut()
  }, [])

  // The host's Supabase session can end without a logout here: it expires, or the host signs out in
  // another tab. The host then leaves the admin screens, whose saves would all fail.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session || !readStoredUser()?.isAdmin) return
      localStorage.removeItem('user')
      setUser(null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value: AuthContextValue = {
    user,
    isAdmin: user?.isAdmin ?? false,
    isAuthenticated: !!user,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
