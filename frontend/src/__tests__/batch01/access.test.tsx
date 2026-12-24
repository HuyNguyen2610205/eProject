import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminRoute } from '@/components/common/AdminRoute'
import { GuestRoute } from '@/components/common/GuestRoute'
import { ProtectedRoute } from '@/components/common/ProtectedRoute'

const auth = vi.hoisted(() => vi.fn())
vi.mock('@/context/useAuth', () => ({ useAuth: auth }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: String }) }))
afterEach(cleanup)

function Destination() {
  const { pathname, search, hash, state } = useLocation()
  const from = state?.from
  return <output>{pathname + search + hash}{from && ' from ' + from.pathname + from.search + from.hash}</output>
}

function visit(Guard: typeof AdminRoute, roles: string[] | null, loading = false, from?: object) {
  auth.mockReturnValue({ isAuthenticated: roles !== null, isLoading: loading, user: roles && { roles } })
  render(<MemoryRouter initialEntries={[{ pathname: '/area', search: '?page=2', hash: '#row', state: { from } }]}>
    <Routes>
      <Route path="/area" element={<Guard><div>content</div></Guard>} />
      <Route path="*" element={<Destination />} />
    </Routes>
  </MemoryRouter>)
  return document.body.textContent
}

it('B01-001 keeps admin content hidden while validating a cached admin', () => {
  visit(AdminRoute, ['Admin'], true)
  expect(screen.getByText(/quản trị/).closest('[role="status"]')).toBeTruthy()
  expect(screen.queryByText('content')).toBeNull()
})
it('B01-002 retains the requested admin filter for guest login', () => {
  expect(visit(AdminRoute, null)).toBe('/login from /area?page=2#row')
})
it('B01-003 denies a regular member the admin screen', () => {
  expect(visit(AdminRoute, ['User'])).toBe('/')
})
it('B01-004 denies a philanthropist with multiple non-admin roles', () => {
  expect(visit(AdminRoute, ['User', 'Philanthropist'])).toBe('/')
})
it('B01-005 fails closed with an empty role list', () => {
  expect(visit(AdminRoute, [])).toBe('/')
})
it('B01-006 rejects a partial admin role name', () => {
  expect(visit(AdminRoute, ['AdminAssistant'])).toBe('/')
})
it('B01-007 recognizes an admin role after a different primary role regardless of case', () => {
  expect(visit(AdminRoute, ['User', 'ADMIN'])).toBe('content')
})
it('B01-008 delays protected redirection during session restore', () => {
  visit(ProtectedRoute, null, true)
  expect(screen.getByText(/phiên làm việc/).closest('[role="status"]')).toBeTruthy()
  expect(screen.queryByText('content')).toBeNull()
})
it('B01-009 preserves member deep link including fragment when login is required', () => {
  expect(visit(ProtectedRoute, null)).toBe('/login from /area?page=2#row')
})
it('B01-010 allows authenticated access without elevated permissions', () => {
  expect(visit(ProtectedRoute, [])).toBe('content')
})
it('B01-011 suppresses login form until guest status is known', () => {
  visit(GuestRoute, null, true)
  expect(screen.getByText(/tải phiên/).closest('[role="status"]')).toBeTruthy()
  expect(screen.queryByText('content')).toBeNull()
})
it('B01-012 shows the guest form even with a pending return path', () => {
  expect(visit(GuestRoute, null, false, { pathname: '/profile' })).toBe('content')
})
it('B01-013 sends a signed-in visitor home without navigation state', () => {
  expect(visit(GuestRoute, ['User'])).toBe('/')
})
it('B01-014 restores query and hash after authentication', () => {
  expect(visit(GuestRoute, ['Admin'], false, { pathname: '/admin', search: '?q=abc', hash: '#results' }))
    .toBe('/admin?q=abc#results')
})
