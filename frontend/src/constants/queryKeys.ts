export const queryKeys = {
  philanthropist: {
    impact: (userId?: string) => ['philanthropist', userId, 'impact'] as const,
    application: (userId?: string) => ['philanthropist', userId, 'application'] as const,
  },
  causes: {
    all: ['causes'] as const,
    active: ['causes', 'active'] as const,
    detail: (id: number | string) => ['causes', id] as const,
  },
  donations: {
    all: (params?: unknown) => ['donations', params] as const,
    donors: (params: unknown) => ['donations', 'donors', params] as const,
    donorGifts: (id: string, page: number) => ['donations', 'donors', id, 'gifts', page] as const,
    trends: (timeZone: string) => ['donations', 'trends', timeZone] as const,
    stats: ['donations', 'stats'] as const,
    recent: ['donations', 'recent'] as const,
  },
  programmes: {
    all: (params?: unknown) => ['programmes', params] as const,
    detail: (id: number) => ['programmes', id] as const,
    registrations: (programmeId: number) => ['programmes', programmeId, 'registrations'] as const,
  },
  content: {
    partners: ['content', 'partners'] as const,
    ngos: ['content', 'ngos'] as const,
    galleries: ['content', 'galleries'] as const,
    aboutPages: ['content', 'about-pages'] as const,
    aboutPage: (slug: string) => ['content', 'about-pages', slug] as const,
  },
  queries: {
    all: ['queries'] as const,
    inbox: (params: unknown) => ['queries', 'inbox', params] as const,
  },
  users: {
    list: (params: unknown) => ['users', params] as const,
  },
  auth: {
    profile: ['auth', 'profile'] as const,
  },
} as const
