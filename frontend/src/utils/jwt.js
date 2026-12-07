/** Decode la partie "payload" d'un JWT (sans verifier la signature : c'est le role du backend). */
export function parseJwt(token) {
  try {
    const payload = token.split('.')[1]
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    )
    return JSON.parse(json)
  } catch {
    return null
  }
}

/** true si le jeton est absent, illisible ou expire (avec une marge de quelques secondes). */
export function isTokenExpired(token, skewSeconds = 10) {
  const payload = token ? parseJwt(token) : null
  if (!payload || !payload.exp) return true
  return payload.exp * 1000 <= Date.now() + skewSeconds * 1000
}
