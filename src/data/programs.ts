import type { Program } from './api'

export const SYSTEMS: Record<Program['platform'], string> = {
  'linux-x86_64': 'Linux',
  'windows-x86_64': 'Windows',
}

export const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`
