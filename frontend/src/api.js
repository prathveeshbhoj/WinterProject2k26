
let csrfToken = null

export function setCsrfToken(token) {
  csrfToken = token
}

export function getCsrfToken() {
  return csrfToken
}

export async function apiRequest(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase()

  const headers = {
    ...(options.headers || {}),
  }

  if (options.body && typeof options.body !== 'string') {
    headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(options.body)
  }

  if (method !== 'GET' && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken
  }

  let response

  try {
    response = await fetch(endpoint, {
      ...options,
      method,
      headers,
      credentials: 'include',
    })
  } catch {
    throw new Error(
      'Unable to connect to the server. Make sure the Flask backend is running.'
    )
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(
      data.error || data.message || `Request failed (${response.status})`
    )
  }

  return data
}

export function apiGet(endpoint) {
  return apiRequest(endpoint)
}

export function apiPost(endpoint, body) {
  return apiRequest(endpoint, {
    method: 'POST',
    body,
  })
}

export function apiPut(endpoint, body) {
  return apiRequest(endpoint, {
    method: 'PUT',
    body,
  })
}

export function apiDelete(endpoint) {
  return apiRequest(endpoint, {
    method: 'DELETE',
  })
}
