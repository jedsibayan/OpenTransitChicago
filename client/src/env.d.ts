interface ImportMetaEnv {
  readonly PUBLIC_API_DEV: string
  readonly PUBLIC_API_PROD: string
  
  readonly CTA_KEY: string
  readonly CTA_ARRIVALS: string
  readonly CTA_FOLLOW: string
  readonly CTA_ALERT_ROUTE_STATUS: string
  readonly CTA_ALERT_DETAILED: string

  readonly PUBLIC_WEATHER_API_KEY: string

  // Server only. Never rename with a PUBLIC_ prefix.
  readonly ANTHROPIC_API_KEY: string
}