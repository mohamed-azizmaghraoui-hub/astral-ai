import api from './api'

export const userService = {
  list: () => api.get('/api/users').then((r) => r.data),
  create: (body) => api.post('/api/users', body).then((r) => r.data),
  update: (id, body) => api.put(`/api/users/${id}`, body).then((r) => r.data),
  deactivate: (id) => api.delete(`/api/users/${id}`),
  audit: (limit = 100) => api.get('/api/audit', { params: { limit } }).then((r) => r.data),
}
