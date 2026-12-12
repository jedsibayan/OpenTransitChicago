import { createSignal, For, Match, Switch } from 'solid-js'
import { RefreshCw, Sparkles } from 'lucide-solid'
import './AlertSummary.scss'

import type { AlertSummary as AlertSummaryData } from '../../pages/api/alerts/summary'

const PUBLIC_API = import.meta.env.DEV ? import.meta.env.PUBLIC_API_DEV : import.meta.env.PUBLIC_API_PROD

// The AI runs only when someone clicks the button, never on page load,
// so a page view costs nothing.
export function AlertSummary() {
    const [ summary, setSummary ] = createSignal<AlertSummaryData | null>(null)
    const [ status, setStatus ] = createSignal<'idle' | 'loading' | 'ready' | 'error'>('idle')

    async function summarize() {
        setStatus('loading')

        try {
            const response = await fetch(PUBLIC_API + '/alerts/summary')
            if(!response.ok) throw new Error(`Summary request failed: ${response.status}`)

            setSummary(await response.json())
            setStatus('ready')
        } catch(error) {
            console.error(error)
            setStatus('error')
        }
    }

    // Text is rendered through Solid's text nodes, never innerHTML, so model
    // output cannot inject markup into the page.
    return <div class="Alert-Summary">
        <Switch>
            <Match when={status() === 'idle' || status() === 'error'}>
                <button type="button" class="summarize" onClick={summarize}>
                    <Sparkles size="1.25rem" />
                    Summarize alerts with AI
                </button>
                <Switch>
                    <Match when={status() === 'error'}>
                        <small class="error">Couldn't get a summary right now. Try again in a minute.</small>
                    </Match>
                </Switch>
            </Match>
            <Match when={status() === 'loading'}>
                <div class="loading">
                    <RefreshCw size="1.25rem" class="icon-refresh" />
                    Summarizing current alerts...
                </div>
            </Match>
            <Match when={status() === 'ready' && summary()}>
                <header>
                    <Sparkles size="1.25rem" />
                    Quick Summary
                </header>
                <p class="overall">{ summary()!.overall }</p>
                <ul>
                    <For each={summary()!.lines}>
                        {(item) => <li><strong>{ item.line }:</strong> { item.summary }</li>}
                    </For>
                </ul>
                <small>AI-generated from CTA alerts (refreshed at most every 30 minutes). Check the full alerts below for details.</small>
            </Match>
        </Switch>
    </div>
}
