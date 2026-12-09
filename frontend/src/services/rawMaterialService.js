import api from './api'

export const rawMaterialService = {
  list: (params) => api.get('/api/raw-materials', { params }).then((r) => r.data),
  create: (body) => api.post('/api/raw-materials', body).then((r) => r.data),
  update: (id, body) => api.put(`/api/raw-materials/${id}`, body).then((r) => r.data),
  remove: (id) => api.delete(`/api/raw-materials/${id}`),
}
