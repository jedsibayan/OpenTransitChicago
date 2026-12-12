import type { APIRoute } from 'astro'
import Anthropic from '@anthropic-ai/sdk'
import * as z from 'zod'
import { runChat, stripLinks } from '../../library/TransitAI'
import { liveTools } from '../../library/TransitData'
import { createRateLimiter, jsonResponse } from '../../library/RateLimit'

// https://docs.astro.build/en/guides/on-demand-rendering/#enabling-on-demand-rendering
export const prerender = false

// Cost guards
const MAX_HISTORY_MESSAGES = 10      // older turns are dropped
const MAX_USER_CHARS = 500           // per user message
const MAX_ASSISTANT_CHARS = 1500     // per replayed assistant message
const MAX_BODY_BYTES = 32 * 1024     // whole request body

const isRateLimited = createRateLimiter(8, 300)

const ChatRequestSchema = z.object({
    messages: z.array(z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000)
    })).min(1).max(40)
})

export type ChatMessage = z.infer<typeof ChatRequestSchema>['messages'][number]

export const POST = (async ({ request, clientAddress }) => {
    if(!import.meta.env.ANTHROPIC_API_KEY && !import.meta.env.DEV) {
        return jsonResponse({ error: 'The assistant is not configured.' }, 503)
    }

    if(isRateLimited(clientAddress ?? 'unknown')) {
        return jsonResponse({ error: 'Too many messages. Try again in a minute.' }, 429)
    }

    // Refuse oversized bodies before reading them into memory. The header can
    // be missing or wrong, so the text is checked again after reading.
    if(Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
        return jsonResponse({ error: 'Request too large.' }, 413)
    }
    const body = await request.text()
    if(body.length > MAX_BODY_BYTES) {
        return jsonResponse({ error: 'Request too large.' }, 413)
    }

    let json: unknown = null
    try { json = JSON.parse(body) } catch {}
    const parsed = ChatRequestSchema.safeParse(json)
    if(!parsed.success) {
        return jsonResponse({ error: 'Invalid request.' }, 400)
    }

    // The browser holds the conversation; the server trims and caps it so a
    // client cannot send a huge (expensive) history.
    let history = parsed.data.messages.slice(-MAX_HISTORY_MESSAGES)
    while(history.length && history[0].role !== 'user') history = history.slice(1)

    const last = history.at(-1)
    if(!last || last.role !== 'user') {
        return jsonResponse({ error: 'Invalid request.' }, 400)
    }
    if(last.content.length > MAX_USER_CHARS) {
        return jsonResponse({ error: `Please keep messages under ${MAX_USER_CHARS} characters.` }, 400)
    }

    const messages: Anthropic.MessageParam[] = history.map(m => ({
        role: m.role,
        content: m.content.slice(0, m.role === 'user' ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS)
    }))

    try {
        // Reads ANTHROPIC_API_KEY (or an `ant auth login` profile in local dev)
        const client = new Anthropic({ apiKey: import.meta.env.ANTHROPIC_API_KEY || undefined })
        const { reply } = await runChat(client, messages, liveTools)

        // Last layer: no links reach the page, whatever the model wrote.
        // (Not inside runChat, so the safety tests still measure the model.)
        return jsonResponse({ reply: stripLinks(reply) })
    } catch(error: any) {
        if(error instanceof Anthropic.AuthenticationError) {
            console.error('Anthropic API key is missing or invalid')
        } else if(error instanceof Anthropic.RateLimitError) {
            console.error('Anthropic API rate limit reached')
        } else {
            console.error(error)
        }

        return jsonResponse({ error: 'The assistant is unavailable right now.' }, 502)
    }
}) satisfies APIRoute
