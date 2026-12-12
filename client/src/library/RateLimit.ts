// Best-effort limits for AI endpoints. Serverless instances do not share
// memory, so these bound a single warm instance, not the whole site. Set a
// monthly spend limit in the Claude Console as the real ceiling.
const MAX_TRACKED_IPS = 5000

export function createRateLimiter(perMinute: number, perDay: number) {
    const requestLog = new Map<string, number[]>()
    let daily = { day: '', count: 0 }

    return function isRateLimited(ip: string) {
        const now = Date.now()
        const recent = (requestLog.get(ip) ?? []).filter(t => now - t < 60_000)
        recent.push(now)

        // Re-insert so the Map stays ordered from least to most recently seen,
        // then drop the least recent IPs. Clearing the whole Map would let
        // someone reset every counter by rotating through many addresses.
        requestLog.delete(ip)
        requestLog.set(ip, recent)
        while(requestLog.size > MAX_TRACKED_IPS) {
            requestLog.delete(requestLog.keys().next().value!)
        }

        const today = new Date().toISOString().slice(0, 10)
        if(daily.day !== today) daily = { day: today, count: 0 }
        daily.count++

        return recent.length > perMinute || daily.count > perDay
    }
}

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            'Netlify-CDN-Cache-Control': 'no-store',
            ...headers
        }
    })
}
