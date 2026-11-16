import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // Dữ liệu còn mới trong 2 phút
      gcTime: 1000 * 60 * 10, // Giữ rác trong bộ nhớ 10 phút
      retry: 1, // Thử lại tối đa 1 lần khi gặp lỗi mạng
      refetchOnWindowFocus: false, // Tránh refetch tự động khi click lại vào tab
      refetchOnReconnect: true, // Tự động refetch khi có mạng lại
    },
    mutations: {
      retry: 0,
    },
  },
})
