import api from './api'

export const productionService = {
  list: (params) => api.get('/api/production', { params }).then((r) => r.data),
  get: (id) => api.get(`/api/production/${id}`).then((r) => r.data),
  create: (body) => api.post('/api/production', body).then((r) => r.data),
  update: (id, body) => api.put(`/api/production/${id}`, body).then((r) => r.data),
  changeStatus: (id, status) => api.patch(`/api/production/${id}/status`, { status }).then((r) => r.data),
  addBatch: (id, body) => api.post(`/api/production/${id}/batches`, body).then((r) => r.data),
  addConsumptions: (batchId, consumptions) =>
    api.post(`/api/production/batches/${batchId}/consumptions`, { consumptions }).then((r) => r.data),
}
