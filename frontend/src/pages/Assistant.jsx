import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, MessageSquarePlus, RefreshCw, Send, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../hooks/useAsync'
import { getErrorMessage } from '../services/api'
import { chatbotService } from '../services/chatbotService'
import { SUGGESTIONS, WELCOME_MESSAGE, matchStaticReply, resolveAnswer, unavailableMessage } from '../config/staticReplies'
import { fmtDateTime } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'

function Message({ message, onRetry }) {
  const isUser = message.sender === 'USER'
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isUser ? 'bg-indigo-600 text-white' : message.error ? 'bg-red-100 text-red-600' : 'bg-slate-200 text-slate-600'}`}>
        {isUser ? <User size={16} /> : <Bot size={16} />}
      </div>
      <div className={`max-w-[80%] ${isUser ? 'items-end' : ''}`}>
        <div
          className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
            isUser ? 'bg-indigo-600 text-white' : message.error ? 'border border-red-200 bg-red-50 text-red-700' : 'border border-slate-200 bg-white text-slate-800'
          }`}
        >
          {message.content}
        </div>
        {message.links?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {message.links.map((l) => (
              <Link key={l.to} to={l.to} className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100">
                {l.label}
              </Link>
            ))}
          </div>
        )}
        <div className={`mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400 ${isUser ? 'justify-end' : ''}`}>
          {message.sentAt && <span>{fmtDateTime(message.sentAt)}</span>}
          {message.static && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-500">Réponse automatique</span>}
          {message.sources?.length > 0 && <span>Sources : {message.sources.join(', ')}</span>}
          {message.error && onRetry && (
            <button type="button" onClick={onRetry} className="font-medium text-indigo-600 hover:underline">
              Réessayer
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Assistant() {
  const { user } = useAuth()
  const conversations = useAsync(() => chatbotService.conversations(), [])
  const health = useAsync(() => chatbotService.health(), [])

  const [conversationId, setConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingConversation, setLoadingConversation] = useState(false)
  const [lastQuestion, setLastQuestion] = useState('')
  const [listError, setListError] = useState('')
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [messages, sending])

  function newConversation() {
    setConversationId(null)
    setMessages([])
    setInput('')
    setLastQuestion('')
  }

  async function openConversation(id) {
    setLoadingConversation(true)
    setListError('')
    try {
      const detail = await chatbotService.conversation(id)
      setConversationId(detail.id)
      setMessages(detail.messages.map((m) => ({ id: m.id, sender: m.sender, content: m.content, sentAt: m.sentAt })))
    } catch (err) {
      setListError(getErrorMessage(err))
    } finally {
      setLoadingConversation(false)
    }
  }

  async function send(text, { retry = false } = {}) {
    const question = text.trim()
    if (!question || sending) return
    setInput('')

    // Question simple (bonjour, aide, « comment… ») : réponse automatique, sans appeler le service IA.
    const reply = matchStaticReply(question, user?.role)
    if (reply) {
      const now = new Date().toISOString()
      setMessages((list) => [
        ...list.filter((m) => !m.error),
        { id: `u-${Date.now()}`, sender: 'USER', content: question, sentAt: now },
        {
          id: `s-${Date.now()}`,
          sender: 'ASSISTANT',
          content: resolveAnswer(reply, { username: user?.username, role: user?.role }),
          links: reply.links,
          static: true,
          sentAt: now,
        },
      ])
      return
    }

    setLastQuestion(question)
    setMessages((list) => [
      ...list.filter((m) => !m.error), // un « Réessayer » remplace l'ancienne bulle d'erreur
      ...(retry ? [] : [{ id: `u-${Date.now()}`, sender: 'USER', content: question, sentAt: new Date().toISOString() }]),
    ])
    setSending(true)
    try {
      const answer = await chatbotService.ask(question, conversationId)
      setConversationId(answer.conversationId)
      setMessages((list) => [
        ...list,
        { id: `a-${answer.messageId}`, sender: 'ASSISTANT', content: answer.answer, sentAt: answer.answeredAt, intent: answer.intent, sources: answer.sources },
      ])
      conversations.reload()
    } catch (err) {
      const status = err.response?.status
      const fallback = status === 503 ? unavailableMessage(user?.role) : null
      const content = fallback
        ? fallback.content
        : status === 403
          ? "Votre rôle n'est pas autorisé à utiliser l'assistant."
          : getErrorMessage(err)
      setMessages((list) => [...list, { id: `e-${Date.now()}`, sender: 'ASSISTANT', content, links: fallback?.links, error: true }])
    } finally {
      setSending(false)
    }
  }

  const aiUp = health.data?.aiService === 'UP'

  return (
    <>
      <PageHeader title="Assistant IA" subtitle="Posez vos questions sur les produits, les stocks, la production et les fiches techniques.">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">Service IA :</span>
          {health.loading && !health.data ? (
            <Badge>Vérification…</Badge>
          ) : health.error ? (
            <Badge color="red">Indisponible</Badge>
          ) : aiUp ? (
            <Badge color="green">En ligne</Badge>
          ) : (
            <Badge color="amber">Hors ligne</Badge>
          )}
          <Button size="sm" variant="ghost" onClick={() => health.reload()} aria-label="Actualiser l'état du service IA">
            <RefreshCw size={14} />
          </Button>
        </div>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <aside className="rounded-xl border border-slate-200 bg-white p-3">
          <Button variant="secondary" size="sm" className="mb-3 w-full" onClick={newConversation}>
            <MessageSquarePlus size={14} /> Nouvelle conversation
          </Button>
          {listError && <p className="mb-2 text-xs text-red-600">{listError}</p>}
          {conversations.loading && !conversations.data && <p className="text-xs text-slate-400">Chargement…</p>}
          {conversations.data?.length === 0 && <p className="text-xs text-slate-400">Aucune conversation.</p>}
          <ul className="max-h-[28rem] space-y-1 overflow-y-auto">
            {(conversations.data ?? []).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => openConversation(c.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 ${conversationId === c.id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700'}`}
                >
                  <span className="line-clamp-2">{c.title}</span>
                  <span className="block text-xs text-slate-400">{fmtDateTime(c.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="flex min-h-[32rem] flex-col rounded-xl border border-slate-200 bg-slate-50">
          <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite" data-testid="chat-messages">
            {loadingConversation && <p className="text-center text-sm text-slate-400">Chargement de la conversation…</p>}
            {!loadingConversation && messages.length === 0 && (
              <div className="mx-auto mt-4 max-w-lg space-y-4">
                <Message message={{ id: 'welcome', sender: 'ASSISTANT', content: WELCOME_MESSAGE, static: true }} />
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <Message key={m.id} message={m} onRetry={() => send(lastQuestion, { retry: true })} />
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-sm text-slate-500" role="status">
                <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
                L'assistant réfléchit…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            className="flex items-end gap-2 border-t border-slate-200 bg-white p-3"
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
          >
            <textarea
              aria-label="Votre question"
              rows={2}
              maxLength={2000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(input)
                }
              }}
              placeholder="Posez votre question… (Entrée pour envoyer, Maj+Entrée pour un retour à la ligne)"
              className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
            <Button type="submit" disabled={!input.trim() || sending} aria-label="Envoyer">
              <Send size={16} />
            </Button>
          </form>
        </section>
      </div>
    </>
  )
}
