// The real weather and time of day where she is, for the window in the room.
// Weather comes from Open-Meteo (open-meteo.com), which is free and needs no account.
// Where she is: the iPad's location if she allows it, otherwise Vancouver. It only asks once.
//
// To try a look without waiting for it, add this to the address: ?sky=snow,14
// (the weather: clear, cloudy, rain, snow, storm or fog, then the hour from 0 to 23)
import { load, save } from './storage.js'

// ---------- Easy things to change ----------
const HOME = { lat: 49.28, lon: -123.12 }       // Vancouver, if she doesn't share her location
const CHECK_EVERY_MINUTES = 15

const clamp01 = (t) => Math.min(1, Math.max(0, t))
const minutesOf = (text) => { const [h, m] = text.slice(11, 16).split(':').map(Number); return h * 60 + m }   // "2026-12-18T07:57" → 477

// Weather codes from Open-Meteo (the WMO codes) to the looks the window can show
function kindOf(code) {
  if (code >= 95) return 'storm'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 51) return 'rain'
  if (code === 45 || code === 48) return 'fog'
  if (code === 3) return 'cloudy'
  return 'clear'
}

// The moon goes round once every 29.53 days. There was a new moon on 6 January 2000 at 18:14 UTC.
function moonPhase(date) {
  const days = (date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000
  return ((days / 29.530588853) % 1 + 1) % 1
}

export function trackWeather() {
  const test = new URLSearchParams(location.search).get('sky')?.split(',')
  let place = JSON.parse(load('cat-place', 'null'))
  // The last weather we got, so it looks right straight away, even offline
  let latest = JSON.parse(load('cat-weather', 'null')) ?? { kind: 'clear', clouds: 0.2, sunrise: 7 * 60 + 30, sunset: 17 * 60, offset: null }

  async function check() {
    const { lat, lon } = place ?? HOME
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        '&current=weather_code,cloud_cover&daily=sunrise,sunset&timezone=auto&forecast_days=1'
      const answer = await (await fetch(url)).json()
      latest = {
        kind: kindOf(answer.current.weather_code),
        clouds: answer.current.cloud_cover / 100,
        sunrise: minutesOf(answer.daily.sunrise[0]),
        sunset: minutesOf(answer.daily.sunset[0]),
        offset: answer.utc_offset_seconds / 60,              // that place's time zone
      }
      save('cat-weather', JSON.stringify(latest))
    } catch { /* offline: keep the last weather we had */ }
  }
  if (!test) { check(); setInterval(check, CHECK_EVERY_MINUTES * 60000) }

  return {
    // Asks for the iPad's location the first time. Call it from a button, so Safari allows the question.
    askForPlace() {
      if (place || test || !navigator.geolocation) return
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          // Rounded to about a kilometre: plenty for the weather, and it's only kept on this iPad
          place = { lat: Math.round(coords.latitude * 100) / 100, lon: Math.round(coords.longitude * 100) / 100 }
          save('cat-place', JSON.stringify(place))
          check()
        },
        () => { place = HOME; save('cat-place', JSON.stringify(HOME)) },     // no thanks: Vancouver, and don't ask again
        { timeout: 15000, maximumAge: 86400000 })
    },

    // How the sky looks right now:
    //   light: 0 at night to 1 in the day.  glow: 1 at sunrise and sunset.  sun: how high the sun is, 0 to 1.
    //   clouds: 0 to 1.  kind: 'clear', 'cloudy', 'rain', 'snow', 'storm' or 'fog'
    //   moon: its phase tonight, 0 new moon, 0.25 first quarter, 0.5 full, 0.75 last quarter
    now() {
      const date = new Date()
      let minutes = date.getHours() * 60 + date.getMinutes()
      if (latest.offset !== null) minutes = (((date.getTime() / 60000 + latest.offset) % 1440) + 1440) % 1440
      let { kind, clouds, sunrise, sunset } = latest
      if (test) {
        kind = test[0] || kind
        clouds = { clear: 0.1, cloudy: 0.95, fog: 0.6 }[kind] ?? 0.85
        if (test[1]) minutes = Number(test[1]) * 60 + 1
      }
      const light = clamp01((minutes - sunrise + 40) / 80) * clamp01((sunset + 40 - minutes) / 80)
      const glow = Math.max(0, 1 - Math.abs(minutes - sunrise) / 70, 1 - Math.abs(minutes - sunset) / 70)
      const sun = clamp01(Math.sin(clamp01((minutes - sunrise) / (sunset - sunrise)) * Math.PI))
      if (kind === 'cloudy') clouds = Math.max(clouds, 0.8)
      if (kind !== 'clear') clouds = Math.max(clouds, 0.6)
      return { light, glow, sun, clouds, kind, moon: moonPhase(date) }
    },
  }
}
