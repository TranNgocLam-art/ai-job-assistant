export async function api(path: string, method = 'GET', body?: unknown) {
  const form = body instanceof FormData
  const r = await fetch('/api' + path, { method, body: form ? body : body ? JSON.stringify(body) : undefined, headers: { 'X-App': '1', ...(body && !form ? { 'Content-Type': 'application/json' } : {}) } })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'Yêu cầu thất bại. Kiểm tra dữ liệu (tin cần ít nhất 20 ký tự) và backend.')
  return d
}

