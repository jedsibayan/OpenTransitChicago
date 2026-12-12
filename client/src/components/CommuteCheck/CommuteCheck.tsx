import { createSignal, For, onMount, Show } from 'solid-js'
import { RefreshCw, Sparkles } from 'lucide-solid'
import './CommuteCheck.scss'

import type TrainStation from '../../library/TrainStation'
import type { CommuteResult } from '../../pages/api/commute'

const PUBLIC_API = import.meta.env.DEV ? import.meta.env.PUBLIC_API_DEV : import.meta.env.PUBLIC_API_PROD
const STORAGE_KEY = 'otc-commute'

interface CommuteCheckProps {
    stations: TrainStation[]
}

const STATUS_LABEL: Record<CommuteResult['status'], string> = {
    good: 'Running normally',
    delays: 'Some delays',
    disrupted: 'Disrupted',
    no_trains: 'No trains predicted'
}

// The AI runs only when the button is pressed. Home and work stations are
// saved in this browser only.
export default function CommuteCheck(props: CommuteCheckProps) {
    const [ home, setHome ] = createSignal('')
    const [ work, setWork ] = createSignal('')
    const [ result, setResult ] = createSignal<CommuteResult | null>(null)
    const [ status, setStatus ] = createSignal<'idle' | 'loading' | 'error'>('idle')
    const [ error, setError ] = createSignal('')

    // One option per station (the list has one row per platform)
    const options = () => {
        const byId = new Map<string, string>()
        for(const s of props.stations ?? []) byId.set(s.mapId, s.descriptiveName)
        return [...byId.entries()].sort((a, b) => a[1].localeCompare(b[1]))
    }

    onMount(() => {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
            setHome(saved.home ?? '')
            setWork(saved.work ?? '')
        } catch {}
    })

    async function check() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ home: home(), work: work() }))
        setStatus('loading')

        try {
            const url = new URL(PUBLIC_API + '/commute', location.origin)
            url.searchParams.set('home', home())
            url.searchParams.set('work', work())

            const response = await fetch(url)
            const data = await response.json().catch(() => ({}))
            if(!response.ok) throw new Error(data.error ?? `Commute request failed: ${response.status}`)

            setResult(data)
            setStatus('idle')
        } catch(e: any) {
            console.error(e)
            setError(e.message || 'Something went wrong.')
            setStatus('error')
        }
    }

    const ready = () => home() && work() && home() !== work()

    return <div class="Commute-Check">
        <div class="pickers">
            <label>
                From (home)
                <select value={home()} onChange={(e) => setHome(e.currentTarget.value)}>
                    <option value="">Choose a station</option>
                    <For each={options()}>{([ id, name ]) => <option value={id} selected={id === home()}>{ name }</option>}</For>
                </select>
            </label>
            <label>
                To (work)
                <select value={work()} onChange={(e) => setWork(e.currentTarget.value)}>
                    <option value="">Choose a station</option>
                    <For each={options()}>{([ id, name ]) => <option value={id} selected={id === work()}>{ name }</option>}</For>
                </select>
            </label>
        </div>

        <button type="button" class="check" onClick={check} disabled={!ready() || status() === 'loading'}>
            <Show when={status() === 'loading'} fallback={<Sparkles size="1.2rem" />}>
                <RefreshCw size="1.2rem" class="icon-refresh" />
            </Show>
            { status() === 'loading' ? 'Checking...' : 'Check my commute' }
        </button>

        <Show when={status() === 'error'}>
            <small class="error">{ error() }</small>
        </Show>

        {/* Model output is rendered as text nodes, never innerHTML */}
        <Show when={status() !== 'loading' && result()}>
            {(r) => <div class={`result ${r().status}`}>
                <div class="status">{ STATUS_LABEL[r().status] }</div>
                <p>{ r().advice }</p>
                <Show when={r().trains.length > 0}>
                    <ul>
                        <For each={r().trains}>
                            {(t) => <li><strong>{ t.minutes_away === 0 ? 'Due' : `${t.minutes_away} min` }</strong> {t.line} Line towards { t.towards }</li>}
                        </For>
                    </ul>
                </Show>
                <small>AI-generated from live CTA data as of { r().as_of }.</small>
            </div>}
        </Show>
    </div>
}
