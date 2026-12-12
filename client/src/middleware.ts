import { defineMiddleware } from 'astro:middleware'

// Security headers for every server-rendered page and API route.
// The Content-Security-Policy starts in report-only mode: browsers log
// violations in the console without blocking anything. Once the site runs
// clean, rename the header to Content-Security-Policy to enforce it.
const CSP = [
    "default-src 'self'",
    // Astro inlines small scripts to hydrate islands
    "script-src 'self' 'unsafe-inline'",
    // Solid components set inline style attributes
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://api.maptiler.com",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'"
].join('; ')

export const onRequest = defineMiddleware(async (_context, next) => {
    const response = await next()
    const headers = response.headers

    headers.set('Content-Security-Policy-Report-Only', CSP)
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set('X-Frame-Options', 'DENY')
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    // Geolocation is used by "Find The Closest Train Station"
    headers.set('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=()')

    return response
})
