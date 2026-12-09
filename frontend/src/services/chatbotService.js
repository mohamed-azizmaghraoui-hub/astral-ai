import api from './api'

// L'assistant peut mettre du temps a repondre (LLM local) : delai plus long que le delai par defaut.
const CHAT_TIMEOUT_MS = 130000

export const chatbotService = {
  ask: (message, conversationId) =>
    api
      .post('/api/ai/chat', { message, conversationId: conversationId ?? null }, { timeout: CHAT_TIMEOUT_MS })
      .then((r) => r.data),
  conversations: () => api.get('/api/ai/conversations').then((r) => r.data),
  conversation: (id) => api.get(`/api/ai/conversations/${id}`).then((r) => r.data),
  health: () => api.get('/api/ai/health').then((r) => r.data),
}
