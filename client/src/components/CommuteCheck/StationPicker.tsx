import { createSignal, createUniqueId, For, onCleanup, onMount, Show } from 'solid-js'
import { ChevronDown, ChevronRight } from 'lucide-solid'
import './StationPicker.scss'

import { BlueRGB, BrownRGB, GreenRGB, OrangeRGB, PinkRGB, PurpleRGB, RedRGB, YellowRGB, type TrainLines } from '../../library/Constants'
import type TrainStation from '../../library/TrainStation'

const LINES = [
    { line: 'Red', color: RedRGB.toString() },
    { line: 'Blue', color: BlueRGB.toString() },
    { line: 'Brown', color: BrownRGB.toString() },
    { line: 'Green', color: GreenRGB.toString() },
    { line: 'Orange', color: OrangeRGB.toString() },
    { line: 'Pink', color: PinkRGB.toString() },
    { line: 'Purple', color: PurpleRGB.toString() },
    { line: 'Yellow', color: YellowRGB.toString() }
] satisfies { line: TrainLines, color: string }[]

// Short wait before a hover switches lines, so moving the mouse diagonally
// towards a stop doesn't change the list on the way there.
const HOVER_DELAY_MS = 100

interface StationPickerProps {
    label: string
    stations: TrainStation[]
    value: string
    onChange: (mapId: string) => void
}

// Lines on the left, the chosen line's stops on the right. Hover, tap or the
// keyboard picks a line; clicking a stop selects it.
export default function StationPicker(props: StationPickerProps) {
    const id = createUniqueId()
    let root!: HTMLDivElement
    let trigger!: HTMLButtonElement
    let stopList: HTMLDivElement | undefined
    let hoverTimer: ReturnType<typeof setTimeout> | undefined

    const [ open, setOpen ] = createSignal(false)
    const [ line, setLine ] = createSignal<TrainLines>('Red')

    // A few platform rows have no line set, so use one of the station's rows that does
    const selected = () => props.stations?.find(s => s.mapId === props.value && s.lines.length > 0)

    // One entry per station (the list has one row per platform)
    const stops = () => {
        const byId = new Map<string, TrainStation>()
        for(const s of props.stations ?? []) {
            if(s.lines.includes(line())) byId.set(s.mapId, s)
        }
        return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
    }

    function showLine(next: TrainLines) {
        clearTimeout(hoverTimer)
        if(next === line()) return
        setLine(next)
        if(stopList) stopList.scrollTop = 0
    }

    function toggle() {
        const current = selected()
        if(!open() && current && !current.lines.includes(line())) setLine(current.lines[0])
        setOpen(v => !v)
    }

    function close(returnFocus = false) {
        clearTimeout(hoverTimer)
        setOpen(false)
        if(returnFocus) trigger.focus()
    }

    function select(mapId: string) {
        props.onChange(mapId)
        close(true)
    }

    // Up/Down move within a column, Right enters the stops, Left goes back
    function onKeyDown(event: KeyboardEvent) {
        if(!open()) return
        if(event.key === 'Escape') {
            event.preventDefault()
            close(true)
            return
        }

        const lineButtons = [...root.querySelectorAll<HTMLButtonElement>('.lines button')]
        const stopButtons = [...root.querySelectorAll<HTMLButtonElement>('.stops button')]
        const active = document.activeElement as HTMLButtonElement
        const column = stopButtons.includes(active) ? stopButtons : lineButtons
        const index = column.indexOf(active)
        const activeLine = lineButtons[LINES.findIndex(l => l.line === line())]

        let target: HTMLButtonElement | undefined
        if(event.key === 'ArrowDown') target = index === -1 ? activeLine : column[Math.min(index + 1, column.length - 1)]
        else if(event.key === 'ArrowUp') target = index === -1 ? activeLine : column[Math.max(index - 1, 0)]
        else if(event.key === 'ArrowRight' && column === lineButtons) target = stopButtons[0]
        else if(event.key === 'ArrowLeft' && column === stopButtons) target = activeLine
        else return

        event.preventDefault()
        target?.focus()
    }

    onMount(() => {
        const onPointerDown = (event: PointerEvent) => {
            if(open() && !root.contains(event.target as Node)) close()
        }
        document.addEventListener('pointerdown', onPointerDown)
        onCleanup(() => {
            document.removeEventListener('pointerdown', onPointerDown)
            clearTimeout(hoverTimer)
        })
    })

    return <div class="Station-Picker" ref={root} onKeyDown={onKeyDown} onFocusOut={(e) => {
        // Tabbing out closes the menu; a null target is just a click on blank space
        if(e.relatedTarget && !root.contains(e.relatedTarget as Node)) close()
    }}>
        <span class="label" id={`${id}-label`}>{ props.label }</span>
        <button type="button" class="trigger" ref={trigger} onClick={toggle}
            id={`${id}-trigger`} aria-expanded={open()} aria-labelledby={`${id}-label ${id}-trigger`}>
            <span>{ selected()?.descriptiveName ?? 'Choose a station' }</span>
            <ChevronDown size="1.2rem" />
        </button>

        <Show when={open()}>
            <div class="station-menu">
                <div class="lines" role="group" aria-label="Train lines">
                    <For each={LINES}>
                        {(l) => <button type="button" class={line() === l.line ? 'active' : ''} aria-pressed={line() === l.line}
                            style={{ 'border-color': l.color }}
                            onPointerEnter={(e) => {
                                if(e.pointerType !== 'mouse') return
                                clearTimeout(hoverTimer)
                                hoverTimer = setTimeout(() => showLine(l.line), HOVER_DELAY_MS)
                            }}
                            onPointerLeave={() => clearTimeout(hoverTimer)}
                            onFocus={() => showLine(l.line)}
                            onClick={() => showLine(l.line)}>
                            { l.line }
                            <ChevronRight size="1rem" />
                        </button>}
                    </For>
                </div>
                <div class="stops" ref={stopList} role="group" aria-label={`${line()} Line stops`}>
                    <For each={stops()}>
                        {(s) => <button type="button" class={s.mapId === props.value ? 'active' : ''}
                            aria-pressed={s.mapId === props.value} onClick={() => select(s.mapId)}>
                            { s.name }
                            <Show when={s.descriptiveInfo}><small>{ s.descriptiveInfo }</small></Show>
                        </button>}
                    </For>
                </div>
            </div>
        </Show>
    </div>
}
