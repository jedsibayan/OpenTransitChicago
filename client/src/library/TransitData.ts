// Live CTA lookups used by the AI features (server only: reads the CTA key).
import { TrainArrivalsSchema } from '../pages/api/train/arrivals'
import { getRailAlerts, stripHtml } from '../pages/api/alerts/summary'
import { stripLinks, type TransitTools } from './TransitAI'

const MAX_ARRIVALS = 10
const MAX_ALERTS = 10

// Feed text goes to the model, so every free-text field is cleaned the same way
function clean(text: string, max = 80) {
    return stripLinks(text).slice(0, max)
}

const chicagoTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', timeStyle: 'short' })

export async function getArrivals(mapId: string) {
    const url = new URL(import.meta.env.CTA_ARRIVALS)
    url.searchParams.append('key', import.meta.env.CTA_KEY)
    url.searchParams.append('mapid', mapId)

    const response = await fetch(url)
    if(!response.ok) throw new Error(`CTA arrivals request failed: ${response.status}`)

    const data = TrainArrivalsSchema.parse(await response.json())

    return {
        station: data.ctatt.eta[0] ? clean(data.ctatt.eta[0].staNm) : null,
        arrivals: data.ctatt.eta.slice(0, MAX_ARRIVALS).map(eta => ({
            line: clean(eta.rt, 10),
            towards: clean(eta.destNm),
            platform: clean(eta.stpDe),
            // CTA times are Chicago local without an offset; minutes-away is
            // computed from the prediction time to avoid timezone mistakes.
            minutes_away: Math.max(0, Math.round((new Date(eta.arrT).getTime() - new Date(eta.prdt).getTime()) / 60000)),
            approaching: eta.isApp === '1',
            delayed: eta.isDly === '1',
            scheduled_only: eta.isSch === '1'
        })),
        as_of: chicagoTime.format(Date.now())
    }
}

export async function getAlerts() {
    const alerts = (await getRailAlerts()).slice(0, MAX_ALERTS)

    return {
        alerts: alerts.map(alert => ({
            headline: clean(alert.Headline, 200),
            impact: clean(alert.Impact),
            severity: Number(alert.SeverityScore),
            details: clean(stripHtml(alert.ShortDescription), 400)
        }))
    }
}

export const liveTools: TransitTools = { getArrivals, getAlerts }
