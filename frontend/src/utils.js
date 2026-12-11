export const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export const fallbackRows = [
  {
    id: '1',
    serial: 'CST-2026-0042',
    design: 'Temple ring',
    gross_weight: '18.450',
    stone_count: 13,
    stone_weight: '1.230',
    status: 'Casting',
    stones: [
      { id: 1, type: 'Ruby', quantity: 5, weight: '0.500' },
      { id: 2, type: 'Diamond', quantity: 8, weight: '0.730' },
    ],
    created_at: new Date().toISOString(),
  },
  {
    id: '2',
    serial: 'CST-2026-0041',
    design: 'Floral pendant',
    gross_weight: '9.120',
    stone_count: 8,
    stone_weight: '0.400',
    status: 'Casting',
    stones: [{ id: 3, type: 'Emerald', quantity: 8, weight: '0.400' }],
    created_at: new Date().toISOString(),
  },
  {
    id: '3',
    serial: 'CST-2026-0040',
    design: 'Plain bangle',
    gross_weight: '32.800',
    stone_count: 0,
    stone_weight: '0.000',
    status: 'Completed',
    stones: [],
    created_at: new Date().toISOString(),
  },
  {
    id: '4',
    serial: 'CST-2026-0039',
    design: 'Stud earrings',
    gross_weight: '4.260',
    stone_count: 2,
    stone_weight: '0.300',
    status: 'Completed',
    stones: [{ id: 4, type: 'Diamond', quantity: 2, weight: '0.300' }],
    created_at: new Date().toISOString(),
  },
]

export async function api(path, options) {
  const headers = { ...options?.headers }
  if (!(options?.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }
  const response = await fetch(`${API}${path}`, {
    credentials: 'include',
    ...options,
    headers,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || 'Could not reach the casting service.')
    error.status = response.status
    throw error
  }
  return data
}

export function formatDecimal(value, maximumFractionDigits = 3) {
  const number = Number(value)
  return Number.isFinite(number)
    ? new Intl.NumberFormat('en-IN', { useGrouping: false, maximumFractionDigits }).format(number)
    : '0'
}

export function formatDate(value, withTime = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(date)
}

export function formatRelativeTime(value) {
  const date = new Date(value)
  const diffMs = Date.now() - date.getTime()
  if (!Number.isFinite(diffMs) || diffMs < 0) return formatDate(value, true)
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return formatDate(value, true)
}

export function exportCastingsCsv(rows) {
  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
  const header = ['Serial', 'Design', 'Gross Weight (g)', 'Stone Count', 'Stones Breakdown', 'Status', 'Created']
  const lines = [
    header.map(escape).join(','),
    ...rows.map((row) => {
      const breakdown = (row.stones || []).map((s) => `${s.type}:${s.quantity}`).join(' | ')
      return [
        row.serial,
        row.design,
        formatDecimal(row.gross_weight),
        row.stone_count ?? 0,
        breakdown || '-',
        row.status,
        formatDate(row.created_at, true),
      ]
        .map(escape)
        .join(',')
    }),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `aurum-castings-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
