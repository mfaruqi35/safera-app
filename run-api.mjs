import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'

const windows = process.platform === 'win32'
const local = windows ? '.venv/Scripts/python.exe' : '.venv/bin/python'
const python = existsSync(local) ? local : windows ? 'python' : 'python3'
const api = spawn(python, ['-m', 'uvicorn', 'api:app', '--host', '127.0.0.1', '--port', '8017'], { stdio: 'inherit' })
api.on('error', error => { console.error(error.message); process.exitCode = 1 })
api.on('exit', code => { process.exitCode = code ?? 1 })
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => api.kill(signal))
