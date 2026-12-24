import { createContext } from 'react'
import { UserProfile } from '@/types/user'
import { LoginCredentials, RegisterCredentials } from '@/types/auth'

export interface AuthContextType {
  user: UserProfile | null
  isAuthenticated: boolean
  isLoading: boolean
  // A cancelled or superseded sign-in must not redirect the user.
  login: (credentials: LoginCredentials) => Promise<void | false>
  register: (credentials: RegisterCredentials) => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  updateUser: (updatedUser: Partial<UserProfile>) => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
