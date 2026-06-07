import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const publicPaths = ['/login', '/auth/callback', '/unauthorized']
      const isPublicPage = publicPaths.some(p => window.location.pathname.startsWith(p))
      if (!isPublicPage) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default api
