import api from './api'

export const analyticsService = {
  dashboard: () => api.get('/api/analytics/dashboard').then((r) => r.data),
  stock: () => api.get('/api/analytics/stock').then((r) => r.data),
  production: (params) => api.get('/api/analytics/production', { params }).then((r) => r.data),
  consumption: (params) => api.get('/api/analytics/consumption', { params }).then((r) => r.data),
}
