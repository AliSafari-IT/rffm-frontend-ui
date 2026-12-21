/** Base URL of rffm-backend-api as the browser sees it (VITE_API_BASE_URL, default same-origin /api). */
export const API_BASE_URL: string = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '')

export const REPO_URL = 'https://github.com/AliSafari-IT'

/** The sign-in service, behind the same address as the API. */
export const AUTH_BASE_URL = `${API_BASE_URL}/auth`
