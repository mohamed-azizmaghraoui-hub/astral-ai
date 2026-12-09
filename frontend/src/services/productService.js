import api from './api'

export const productService = {
  list: (params) => api.get('/api/products', { params }).then((r) => r.data),
  get: (id) => api.get(`/api/products/${id}`).then((r) => r.data),
  create: (body) => api.post('/api/products', body).then((r) => r.data),
  update: (id, body) => api.put(`/api/products/${id}`, body).then((r) => r.data),
  deactivate: (id) => api.delete(`/api/products/${id}`),
  activate: (id) => api.patch(`/api/products/${id}/activate`).then((r) => r.data),
  documents: (id) => api.get(`/api/products/${id}/documents`).then((r) => r.data),
  addDocument: (id, body) => api.post(`/api/products/${id}/documents`, body).then((r) => r.data),
  deleteDocument: (id, documentId) => api.delete(`/api/products/${id}/documents/${documentId}`),
}
