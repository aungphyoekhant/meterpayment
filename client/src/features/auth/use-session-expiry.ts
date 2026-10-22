import { useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'

import { SESSION_EXPIRED_EVENT } from './session'

/**
 * Sends the app to the login page when the session expires.
 *
 * The api client cannot navigate itself: importing the router there would
 * make a cycle (the router loads the routes, the routes load the services,
 * the services load the api client). It fires an event instead.
 */
export function useSessionExpiryRedirect() {
  const navigate = useNavigate()

  useEffect(() => {
    const onExpired = () => {
      void navigate({ to: '/login' })
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [navigate])
}
