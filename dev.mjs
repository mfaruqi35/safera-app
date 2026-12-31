import { concurrently } from 'concurrently'

const website = 'http://127.0.0.1:5173/'
const api = 'http://127.0.0.1:8017/openapi.json'

async function isRunning(url, matches) {
  let response
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'manual' })
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
    throw error
  }
  if (!response.ok || !(await matches(response))) {
    throw new Error('Port ' + new URL(url).port + ' sedang dipakai layanan lain.')
  }
  return true
}

const [hasWebsite, hasApi] = await Promise.all([
  isRunning(website, async response => (await response.text()).includes('<title>SAFERA')),
  isRunning(api, async response => (await response.json()).info?.title === 'SAFERA API'),
])

const commands = []
if (!hasApi) commands.push({ name: 'api', command: 'pnpm run api' })
if (!hasWebsite) {
  commands.push({ name: 'web', command: 'vite --host 127.0.0.1 --port 5173 --strictPort' })
}

if (hasWebsite) console.log('Buka SAFERA di ' + website)
if (commands.length) {
  const { result } = concurrently(commands, { killOthersOn: ['failure', 'success'] })
  await result.catch(() => { process.exitCode = 1 })
} else {
  console.log('Website dan API sudah aktif. Proses yang ada tetap digunakan.')
}
