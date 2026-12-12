import { createSignal, For, Show } from 'solid-js'
import { MessageCircle, Send, X, RefreshCw } from 'lucide-solid'
import './ChatWidget.scss'

import type { ChatMessage } from '../../pages/api/chat'

const PUBLIC_API = import.meta.env.DEV ? import.meta.env.PUBLIC_API_DEV : import.meta.env.PUBLIC_API_PROD
const MAX_CHARS = 500
const STORAGE_KEY = 'otc-chat'

const SUGGESTIONS = [
    'When is the next train at Belmont?',
    'Any delays on the Red Line?',
    'Is Clark/Lake wheelchair accessible?'
]

// Saved history is checked before use: a corrupted or edited value would
// otherwise break the widget.
function loadHistory(): ChatMessage[] {
    try {
        const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
        if(!Array.isArray(saved)) return []

        return saved.filter((m): m is ChatMessage =>
            m !== null && typeof m === 'object' &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' && m.content.length > 0
        ).slice(-20)
    } catch {
        return []
    }
}

// The model is only called when the user sends a message; opening the
// widget costs nothing.
export default function ChatWidget() {
    const [ open, setOpen ] = createSignal(false)
    const [ messages, setMessages ] = createSignal<ChatMessage[]>([])
    const [ input, setInput ] = createSignal('')
    const [ loading, setLoading ] = createSignal(false)
    const [ error, setError ] = createSignal<string | null>(null)
    let list: HTMLDivElement | undefined

    function save(next: ChatMessage[]) {
        setMessages(next)
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        queueMicrotask(() => list?.scrollTo({ top: list.scrollHeight }))
    }

    function toggle() {
        if(!open() && messages().length === 0) setMessages(loadHistory())
        setOpen(v => !v)
    }

    async function send(text: string) {
        text = text.trim()
        if(!text || loading()) return

        const next = [...messages(), { role: 'user', content: text } satisfies ChatMessage]
        save(next)
        setInput('')
        setError(null)
        setLoading(true)

        try {
            const response = await fetch(PUBLIC_API + '/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: next })
            })
            const data = await response.json().catch(() => ({}))

            if(!response.ok || typeof data.reply !== 'string') {
                throw new Error(data.error ?? `Chat request failed: ${response.status}`)
            }

            save([...next, { role: 'assistant', content: data.reply }])
        } catch(e: any) {
            console.error(e)
            setError(e.message || 'Something went wrong.')
        } finally {
            setLoading(false)
        }
    }

    function clear() {
        save([])
        setError(null)
    }

    // Replies render as text nodes, never innerHTML, so model output cannot
    // inject markup into the page.
    return <div class="Chat-Widget">
        <Show when={open()}>
            <section class="panel" aria-label="Transit assistant">
                <header>
                    <span><MessageCircle size="1.1rem" /> Transit Assistant</span>
                    <div>
                        <button type="button" class="link" onClick={clear}>Clear</button>
                        <button type="button" class="icon" onClick={toggle} aria-label="Close"><X size="1.2rem" /></button>
                    </div>
                </header>

                <div class="messages" ref={list}>
                    <Show when={messages().length === 0}>
                        <p class="hint">Ask about arrivals, stations, or delays. Try:</p>
                        <For each={SUGGESTIONS}>
                            {(s) => <button type="button" class="suggestion" onClick={() => send(s)}>{ s }</button>}
                        </For>
                    </Show>
                    <For each={messages()}>
                        {(m) => <div class={`bubble ${m.role}`}>{ m.content }</div>}
                    </For>
                    <Show when={loading()}>
                        <div class="bubble assistant loading"><RefreshCw size="1rem" class="icon-refresh" /> Checking live data...</div>
                    </Show>
                    <Show when={error()}>
                        <div class="error">{ error() }</div>
                    </Show>
                </div>

                <form onSubmit={(e) => { e.preventDefault(); send(input()) }}>
                    <input
                        type="text"
                        placeholder="Ask about CTA trains..."
                        maxLength={MAX_CHARS}
                        value={input()}
                        onInput={(e) => setInput(e.currentTarget.value)}
                        disabled={loading()}
                    />
                    <button type="submit" class="icon" disabled={loading() || !input().trim()} aria-label="Send"><Send size="1.2rem" /></button>
                </form>
                <small>AI answers from live CTA data. Double-check before you run for a train.</small>
            </section>
        </Show>

        <Show when={!open()}>
            <button type="button" class="launcher" onClick={toggle} aria-label="Open transit assistant">
                <MessageCircle size="1.5rem" />
            </button>
        </Show>
    </div>
}
