import api from './api'

export const stockService = {
  list: (params) => api.get('/api/stocks', { params }).then((r) => r.data),
  low: () => api.get('/api/stocks/low').then((r) => r.data),
  updateSettings: (id, body) => api.put(`/api/stocks/${id}/settings`, body).then((r) => r.data),
  recordMovement: (body) => api.post('/api/stocks/movements', body).then((r) => r.data),
  movements: (params) => api.get('/api/stocks/movements', { params }).then((r) => r.data),
}
