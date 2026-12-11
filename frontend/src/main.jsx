import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  AlertCircle,
  Boxes,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  Eye,
  EyeOff,
  Gem,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  Package,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import './styles.css'
import { api, exportCastingsCsv, fallbackRows, formatDate, formatDecimal } from './utils'
import {
  CastingDrawer,
  CastingModal,
  CommandPalette,
  ConfirmDialog,
  InventoryModal,
} from './components/Modals'
import {
  AuditTimeline,
  EmptyState,
  NewOrderForm,
  OrderRegister,
  StoneManager,
} from './components/Views'

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'stones', label: 'Stones', icon: Gem },
  { id: 'new', label: 'Castings', icon: Package },
  { id: 'order', label: 'Orders', icon: ClipboardList },
]

const PAGE_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Real-time overview of castings.',
  },
  stones: {
    title: 'Stones',
    subtitle: 'Manage master stone types used across casting designs.',
  },
  new: {
    title: 'Castings',
    subtitle: 'Register a new casting design with base weight and stone setup.',
  },
  order: {
    title: 'Orders',
    subtitle: 'Manage customer orders, mark completed, and track stone requirements.',
  },
  orders: {
    title: 'New Order',
    subtitle: 'Select castings and target weights to compute stone requirements live.',
  },
  audit: {
    title: 'Activity Log',
    subtitle: 'Live audit trail of studio changes across castings, orders, and stones.',
  },
  inventory: {
    title: 'Workshop Inventory',
    subtitle: 'Track raw metals, stones, and consumables.',
  },
}

function CastingsTable({ rows, onInspect, onEdit, onDelete }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Serial</th>
            <th>Photo</th>
            <th>Design</th>
            <th>Gross Weight</th>
            <th>Stones</th>
            <th>Created</th>
            <th style={{ textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const stoneCount = row.stones?.length
              ? row.stones.reduce((sum, stone) => sum + Number(stone.quantity ?? 1), 0)
              : Number(row.stone_count) || 0

            return (
              <tr
                key={row.id}
                className="clickable-row"
                onClick={() => onInspect(row)}
              >
                <td className="serial-cell">{row.serial}</td>
                <td>
                  {row.photo_url ? (
                    <button
                      type="button"
                      className="casting-photo-thumb-button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onInspect(row)
                      }}
                      aria-label={`View design photo for ${row.serial}`}
                      title="View design photo"
                    >
                      <img className="casting-photo-thumb" src={row.photo_url} alt={`${row.design} design`} />
                    </button>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td className="design-cell">{row.design}</td>
                <td>
                  <span className="weight-pill">{formatDecimal(row.gross_weight)} g</span>
                </td>
                <td>
                  {stoneCount > 0 ? (
                    <button
                      type="button"
                      className="stone-chip-btn"
                      onClick={(event) => {
                        event.stopPropagation()
                        onInspect(row)
                      }}
                      title="View stone breakdown"
                    >
                      <Gem size={12} />
                      <span>{stoneCount} pcs</span>
                    </button>
                  ) : (
                    <span className="muted">Plain</span>
                  )}
                </td>
                <td style={{ color: 'var(--muted)', fontSize: 12 }}>{formatDate(row.created_at)}</td>
                <td>
                  <div className="row-actions-cell">
                    <button
                      type="button"
                      className="action-icon-btn"
                      onClick={(event) => {
                        event.stopPropagation()
                        onInspect(row)
                      }}
                      aria-label={`Inspect ${row.serial}`}
                      title="Inspect details"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      className="action-icon-btn"
                      onClick={(event) => {
                        event.stopPropagation()
                        onEdit(row)
                      }}
                      aria-label={`Edit ${row.serial}`}
                      title="Edit casting"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="action-icon-btn danger"
                      onClick={(event) => {
                        event.stopPropagation()
                        onDelete(row)
                      }}
                      aria-label={`Delete ${row.serial}`}
                      title="Delete casting"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function LoginScreen({ onSignedIn }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await api('/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      onSignedIn()
    } catch (err) {
      setError(
        err.message.includes('fetch')
          ? 'Could not reach the backend server. Please try again.'
          : err.message,
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-shell">
      <section className="login-card" aria-label="Workshop sign in">
        <div className="login-brand">
          <div className="brand-logo-box">
            <Sparkles size={18} strokeWidth={2} />
          </div>
          <div className="brand-text">
            <strong>Casting</strong>
            <span>Workshop Studio</span>
          </div>
        </div>

        <div className="login-header">
          <h1>Sign in to your studio</h1>
        </div>

        <form className="login-form" onSubmit={submit}>
          <div className="login-field">
            <label htmlFor="login-email">Email address</label>
            <div className="login-input-wrap">
              <Mail size={16} />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="name@inverosoft.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
          </div>

          <div className="login-field">
            <label htmlFor="login-password">Password</label>
            <div className="login-input-wrap">
              <Lock size={16} />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="login-toggle-pw"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="btn-primary" style={{ height: 42, marginTop: 4 }} disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="login-footer">
          <span>InveroSoft</span>
        </div>
      </section>
    </div>
  )
}

function App() {
  const [authState, setAuthState] = useState('checking')
  const [active, setActive] = useState('dashboard')
  const [data, setData] = useState({ metrics: {}, recent_castings: [], inventory: [], recent_audit: [] })
  const [orders, setOrders] = useState([])
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [updatingOrderId, setUpdatingOrderId] = useState(null)
  const [stones, setStones] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [apiError, setApiError] = useState(false)

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState('')
  const [editingCasting, setEditingCasting] = useState(null)
  const [inspectingCasting, setInspectingCasting] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [deletingBusy, setDeletingBusy] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
  }, [])

  const refresh = useCallback(async () => {
    try {
      const result = await api('/summary/')
      setData(result)
      setApiError(false)
    } catch (err) {
      if (err?.status === 401) {
        setAuthState('unauthenticated')
        return
      }
      setData({
        metrics: {
          total_castings: fallbackRows.length,
          total_orders: 0,
          pending_orders: 0,
          completed_orders: 0,
          completed_castings: fallbackRows.filter((row) => row.status === 'Completed').length,
          pieces_today: 4,
          metal_cast_today: '64.63',
          in_casting: 2,
        },
        recent_castings: fallbackRows,
        inventory: [],
        recent_audit: [],
      })
      setApiError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  const refreshOrders = useCallback(async () => {
    try {
      const result = await api('/orders/')
      setOrders(result.orders || [])
    } catch (err) {
      if (err?.status === 401) {
        setAuthState('unauthenticated')
        return
      }
      setOrders([])
    }
  }, [])

  const refreshStones = useCallback(async () => {
    try {
      const result = await api('/stones/')
      setStones(result.stone_types || [])
    } catch (err) {
      if (err?.status === 401) {
        setAuthState('unauthenticated')
        return
      }
      setStones([])
    }
  }, [])

  const refreshAll = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([refresh(), refreshOrders(), refreshStones()])
    setRefreshing(false)
  }, [refresh, refreshOrders, refreshStones])

  useEffect(() => {
    let activeMount = true
    api('/auth/status/')
      .then((res) => {
        if (!activeMount) return
        setAuthState(res.authenticated ? 'authenticated' : 'unauthenticated')
      })
      .catch(() => {
        if (!activeMount) return
        setAuthState('authenticated')
      })
    return () => {
      activeMount = false
    }
  }, [])

  useEffect(() => {
    if (authState === 'authenticated') {
      refreshAll()
    }
  }, [authState, refreshAll])

  async function handleSignOut() {
    try {
      await api('/auth/logout/', { method: 'POST' })
    } catch {
      // Clear client session state even if request fails
    }
    setAuthState('unauthenticated')
    setActive('dashboard')
  }

  useEffect(() => {
    if (!toast) return undefined
    const timeout = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCmdOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const allCastings = data.recent_castings || []
  const stoneTypes = useMemo(() => stones.map((stone) => stone.name), [stones])

  const counts = useMemo(() => {
    const today = new Date().toDateString()
    return {
      all: allCastings.length,
      casting: allCastings.filter((r) => r.status === 'Casting').length,
      completed: allCastings.filter((r) => r.status === 'Completed').length,
      today: allCastings.filter((r) => new Date(r.created_at).toDateString() === today).length,
    }
  }, [allCastings])

  const rows = useMemo(() => {
    let result = allCastings
    const term = query.trim().toLowerCase()
    if (term) {
      result = result.filter((row) => `${row.serial} ${row.design}`.toLowerCase().includes(term))
    }
    if (filter === 'casting') result = result.filter((row) => row.status === 'Casting')
    if (filter === 'completed') result = result.filter((row) => row.status === 'Completed')
    if (filter === 'today') {
      const today = new Date().toDateString()
      result = result.filter((row) => new Date(row.created_at).toDateString() === today)
    }
    return result
  }, [allCastings, query, filter])

  const totalCastingsCount = data.metrics?.total_castings ?? allCastings.length
  const totalOrdersCount = data.metrics?.total_orders ?? orders.length
  const completedOrdersCount =
    data.metrics?.completed_orders ?? orders.filter((order) => order.status === 'Completed').length
  const pendingOrdersCount =
    data.metrics?.pending_orders ?? Math.max(0, totalOrdersCount - completedOrdersCount)
  const orderCompletionPct =
    totalOrdersCount > 0 ? Math.round((completedOrdersCount / totalOrdersCount) * 100) : 0
  const orderPendingPct =
    totalOrdersCount > 0 ? Math.max(0, 100 - orderCompletionPct) : 0

  function selectPage(id) {
    setActive(id)
    setSidebarOpen(false)
  }

  async function updateOrderStatus(order, status) {
    setUpdatingOrderId(order.id)
    try {
      await api(`/orders/${order.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await Promise.all([refreshOrders(), refresh()])
      showToast(`${order.order_number} marked as ${status}`)
    } catch (err) {
      showToast(err.message || 'Could not update order status.', 'error')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDelete) return
    setDeletingBusy(true)
    try {
      if (confirmDelete.type === 'casting') {
        await api(`/castings/${confirmDelete.item.id}/`, { method: 'DELETE' })
        await Promise.all([refresh(), refreshOrders()])
        showToast(`${confirmDelete.item.serial} deleted`)
      } else if (confirmDelete.type === 'order') {
        await api(`/orders/${confirmDelete.item.id}/`, { method: 'DELETE' })
        await Promise.all([refreshOrders(), refresh()])
        showToast(`${confirmDelete.item.order_number} deleted`)
      } else if (confirmDelete.type === 'stone') {
        await api(`/stones/${confirmDelete.item.id}/`, { method: 'DELETE' })
        await refreshStones()
        showToast(`${confirmDelete.item.name} removed from catalog`)
      } else if (confirmDelete.type === 'audit-all') {
        await api('/audit/', { method: 'DELETE' })
        await refresh()
        showToast('Activity history deleted')
      } else if (confirmDelete.type === 'audit') {
        await api(`/audit/${confirmDelete.item.id}/`, { method: 'DELETE' })
        await refresh()
        showToast('Activity deleted')
      }
      setConfirmDelete(null)
    } catch (err) {
      showToast(err.message || 'Delete failed.', 'error')
    } finally {
      setDeletingBusy(false)
    }
  }

  const meta = PAGE_META[active] || PAGE_META.dashboard

  const getBadge = (id) => {
    if (id === 'dashboard') return totalCastingsCount
    if (id === 'stones') return stones.length
    if (id === 'order') return totalOrdersCount
    return 0
  }

  if (authState === 'checking') {
    return (
      <div className="login-shell">
        <div className="table-loading" style={{ height: 'auto' }}>
          <span className="loading-spinner" />
          Checking session…
        </div>
      </div>
    )
  }

  if (authState === 'unauthenticated') {
    return <LoginScreen onSignedIn={() => setAuthState('authenticated')} />
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <div className="brand-logo-box">
              <Sparkles size={18} strokeWidth={2} />
            </div>
            <div className="brand-text">
              <strong>Casting</strong>
              <span>Workshop Studio</span>
            </div>
          </div>
          <button
              className={`icon-button sidebar-close ${sidebarOpen ? 'sidebar-close-visible' : ''}`}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          {navItems.map(({ id, label, icon: Icon }) => {
            const count = getBadge(id)
            const isActive = active === id || (id === 'order' && active === 'orders')
            return (
              <button
                key={id}
                onClick={() => {
                  if (id === 'order') setOrderStatusFilter('all')
                  selectPage(id)
                }}
                className={`nav-item ${isActive ? 'nav-active' : ''}`}
              >
                <Icon size={17} strokeWidth={1.9} />
                <span>{label}</span>
                {count > 0 && <em className="nav-badge">{count}</em>}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-bottom">
          <div className="studio-card">
            <div className="studio-avatar">IS</div>
            <div className="studio-info">
              <strong>InveroSoft</strong>
            </div>
            {!apiError && (
              <button type="button" className="studio-signout" onClick={() => setConfirmLogout(true)} aria-label="Sign out" title="Sign out">
                <LogOut size={16} />
              </button>
            )}
          </div>
          <div className="sidebar-status-line">
            <span className="status-dot-wrap">
              <span className={`live-dot ${apiError ? 'offline' : ''}`} />
              {apiError ? 'Preview Mode' : 'Database Connected'}
            </span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-expanded={sidebarOpen}
            >
              <Menu size={19} />
            </button>
            <div className="topbar-page-copy">
              <div className="topbar-title-row">
                <h1>{meta.title}</h1>
              </div>
              <p>{meta.subtitle}</p>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick search"
              title="Open Quick Search (Ctrl+K)"
            >
              <Search size={14} />
              <span>Search</span>
              <kbd className="kbd-chip">⌘K</kbd>
            </button>

            <span className="date-pill">
              <CalendarDays size={14} />
              {formatDate(new Date())}
            </span>

            <button
              type="button"
              className={`icon-button ${refreshing ? 'spinning' : ''}`}
              onClick={refreshAll}
              title="Refresh workshop data"
              aria-label="Refresh data"
            >
              <RefreshCw size={16} />
            </button>

            <button
              type="button"
              className="icon-button"
              onClick={() => selectPage('audit')}
              title="Activity log"
              aria-label="Activity log"
            >
              <Activity size={16} />
            </button>

            {active === 'order' || active === 'orders' ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => selectPage('orders')}
              >
                <Plus size={16} />
                <span className="btn-label-hide-sm">New Order</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setModal('casting')}
              >
                <Plus size={16} />
                <span className="btn-label-hide-sm">New casting</span>
              </button>
            )}
          </div>
        </header>

        <div className="page-content">
          {apiError && (
            <div className="api-notice">
              <AlertCircle size={16} />
              <span>
                <strong>Preview Mode:</strong> Could not reach Django API — showing sample workshop records.
              </span>
              <button type="button" onClick={refreshAll}>
                Retry connection
              </button>
            </div>
          )}

          {active === 'dashboard' && (
            <>
              <section className="stats-grid">
                <button
                  type="button"
                  className="stat-card interactive"
                  onClick={() => setFilter('all')}
                >
                  <div className="stat-card-top">
                    <span className="stat-label">Casting</span>
                    <div className="stat-icon emerald">
                      <Package size={18} />
                    </div>
                  </div>
                  <div className="stat-value-row">
                    <strong className="stat-value">{totalCastingsCount}</strong>
                    <span className="stat-sub">{data.metrics?.pieces_today ?? 0} today</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="stat-card interactive"
                  onClick={() => {
                    setOrderStatusFilter('all')
                    selectPage('order')
                  }}
                >
                  <div className="stat-card-top">
                    <span className="stat-label">Orders</span>
                    <div className="stat-icon blue">
                      <ClipboardList size={18} />
                    </div>
                  </div>
                  <div className="stat-value-row">
                    <strong className="stat-value">{totalOrdersCount}</strong>
                    <span className="stat-sub">{pendingOrdersCount} pending</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="stat-card interactive"
                  onClick={() => selectPage('stones')}
                >
                  <div className="stat-card-top">
                    <span className="stat-label">Stones</span>
                    <div className="stat-icon teal">
                      <Gem size={18} />
                    </div>
                  </div>
                  <div className="stat-value-row">
                    <strong className="stat-value">{stones.length}</strong>
                    <span className="stat-sub">Manage types →</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="stat-card interactive"
                  onClick={() => {
                    setOrderStatusFilter('completed')
                    selectPage('order')
                  }}
                >
                  <div className="stat-card-top">
                    <span className="stat-label">Completed</span>
                    <div className="stat-icon amber">
                      <CheckCircle2 size={18} />
                    </div>
                  </div>
                  <div className="stat-value-row">
                    <strong className="stat-value">{completedOrdersCount}</strong>
                    <span className="stat-sub">
                      {orderCompletionPct}% of orders
                    </span>
                  </div>
                  <div className="stat-progress">
                    <div
                      className="stat-progress-fill"
                      style={{ width: `${orderCompletionPct}%` }}
                    />
                  </div>
                </button>
              </section>

              <section className="pipeline-strip">
                <div className="pipeline-card">
                  <div className="pipeline-copy">
                    <strong>Order Pipeline</strong>
                    <span>
                      {totalOrdersCount
                        ? `${pendingOrdersCount} pending · ${completedOrdersCount} completed`
                        : 'Create an order to track completion progress'}
                    </span>
                  </div>
                  <div className="pipeline-bar-wrap">
                    <div className="pipeline-bar">
                      <div
                        className="pipeline-bar-casting"
                        style={{ width: `${orderPendingPct}%` }}
                      />
                      <div
                        className="pipeline-bar-completed"
                        style={{ width: `${orderCompletionPct}%` }}
                      />
                    </div>
                    <div className="pipeline-legend">
                      <span className="legend-item">
                        <span className="legend-dot" style={{ background: '#f59e0b' }} />
                        Pending ({orderPendingPct}%)
                      </span>
                      <span className="legend-item">
                        <span className="legend-dot" style={{ background: '#10b981' }} />
                        Completed ({orderCompletionPct}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="today-weights-card">
                  <div className="weight-metric">
                    <span>Metal Cast Today</span>
                    <strong className="mono">
                      {formatDecimal(data.metrics?.metal_cast_today ?? 0)}
                      <small>g</small>
                    </strong>
                  </div>
                  <div className="weight-divider" />
                  <div className="weight-metric">
                    <span>Pieces Today</span>
                    <strong className="mono">{data.metrics?.pieces_today ?? 0}</strong>
                  </div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div className="section-title-wrap">
                    <div className="section-icon">
                      <Clock3 size={18} />
                    </div>
                    <div>
                      <h2>Casting Register</h2>
                    </div>
                  </div>

                  <div className="table-controls">
                    <div className="segmented-tabs" role="tablist" aria-label="Filter castings">
                      {[
                        { id: 'all', label: 'All', count: counts.all },
                        { id: 'today', label: 'Today', count: counts.today },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          className={`seg-tab ${filter === tab.id ? 'active' : ''}`}
                          onClick={() => setFilter(tab.id)}
                        >
                          {tab.label}
                          <span className="seg-count">{tab.count}</span>
                        </button>
                      ))}
                    </div>

                    <label className="search-field">
                      <Search size={15} />
                      <input
                        placeholder="Search serial or design…"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </label>

                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={!rows.length}
                      onClick={() => {
                        exportCastingsCsv(rows)
                        showToast(`Exported ${rows.length} casting(s) to CSV`)
                      }}
                      title="Export current view to CSV"
                    >
                      <Download size={14} /> Export
                    </button>

                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => window.print()}
                      title="Print register"
                    >
                      <Printer size={14} /> Print
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="table-loading">
                    <span className="loading-spinner" />
                    Loading workshop data…
                  </div>
                ) : rows.length ? (
                  <CastingsTable
                    rows={rows}
                    onInspect={(row) => setInspectingCasting(row)}
                    onEdit={(row) => {
                      setEditingCasting(row)
                      setModal('edit-casting')
                    }}
                    onDelete={(row) => setConfirmDelete({ type: 'casting', item: row })}
                  />
                ) : (
                  <EmptyState
                    title={query || filter !== 'all' ? 'No matching castings' : 'Your workshop register is ready'}
                    text={
                      query || filter !== 'all'
                        ? 'Try clearing your search or switching the status filter.'
                        : 'Create your first casting design to track weights, stones, and orders.'
                    }
                    icon={query || filter !== 'all' ? Search : Sparkles}
                    action={
                      !query &&
                      filter === 'all' && (
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ marginTop: 8 }}
                          onClick={() => setModal('casting')}
                        >
                          <Plus size={15} /> Create first casting
                        </button>
                      )
                    }
                  />
                )}

                <div className="panel-footer">
                  <span>
                    Showing <strong>{rows.length}</strong> of <strong>{allCastings.length}</strong> castings
                  </span>
                </div>
              </section>
            </>
          )}

          {active === 'new' && (
            <CastingModal
              inline
              stoneTypes={stoneTypes}
              onClose={() => setActive('dashboard')}
              onSaved={async (casting) => {
                await refresh()
                setActive('dashboard')
                showToast(`${casting.serial} added to your casting register`)
              }}
            />
          )}

          {active === 'orders' && (
            <section className="panel">
              <div className="panel-heading">
                <div className="section-title-wrap">
                  <div className="section-icon">
                    <ClipboardList size={18} />
                  </div>
                  <div>
                    <h2>New Order</h2>
                    <p className="panel-caption">
                      Stone requirements scale automatically from each casting&apos;s base weight
                    </p>
                  </div>
                </div>
                <button type="button" className="btn-secondary" onClick={() => selectPage('order')}>
                  Back to Orders
                </button>
              </div>
              <NewOrderForm
                castings={allCastings}
                onSaved={async (order) => {
                  await Promise.all([refreshOrders(), refresh()])
                  setOrderStatusFilter('all')
                  setActive('order')
                  showToast(`${order.order_number} saved successfully`)
                }}
              />
            </section>
          )}

          {active === 'order' && (
            <section className="panel">
              <OrderRegister
                orders={orders}
                statusFilter={orderStatusFilter}
                onStatusFilterChange={setOrderStatusFilter}
                onStatusToggle={updateOrderStatus}
                updatingOrderId={updatingOrderId}
                onRequestDelete={(order) => setConfirmDelete({ type: 'order', item: order })}
                onCreateNew={() => selectPage('orders')}
              />
            </section>
          )}

          {active === 'stones' && (
            <section className="panel">
              <div className="panel-heading">
                <div className="section-title-wrap">
                  <div className="section-icon teal">
                    <Gem size={18} />
                  </div>
                  <div>
                    <h2>Stones</h2>
                  </div>
                </div>
              </div>
              <StoneManager
                stones={stones}
                castings={allCastings}
                onAdded={async (stone) => {
                  await refreshStones()
                  showToast(`${stone.name} added to stones`)
                }}
                onRequestDelete={(stone) => setConfirmDelete({ type: 'stone', item: stone })}
              />
            </section>
          )}

          {active === 'audit' && (
            <section className="panel">
              <AuditTimeline
                entries={data.recent_audit || []}
                onDeleteAll={() => setConfirmDelete({ type: 'audit-all' })}
                onDeleteEntry={(entry) => setConfirmDelete({ type: 'audit', item: entry })}
              />
            </section>
          )}

          {active === 'inventory' && (
            <section className="panel">
              <div className="panel-heading">
                <div className="section-title-wrap">
                  <div className="section-icon">
                    <Boxes size={18} />
                  </div>
                  <div>
                    <h2>Workshop Inventory</h2>
                    <p className="panel-caption">
                      {data.inventory?.length || 0} material{data.inventory?.length === 1 ? '' : 's'} tracked
                    </p>
                  </div>
                </div>
                <button type="button" className="btn-primary" onClick={() => setModal('inventory')}>
                  <Plus size={15} /> Add stock
                </button>
              </div>
              {data.inventory?.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Category</th>
                        <th>Quantity</th>
                        <th>Reorder Point</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.inventory.map((item) => {
                        const low = Number(item.quantity) <= Number(item.reorder_level)
                        return (
                          <tr key={item.id}>
                            <td className="design-cell">{item.name}</td>
                            <td>{item.category}</td>
                            <td className="mono">
                              {formatDecimal(item.quantity)} {item.unit}
                            </td>
                            <td className="mono">
                              {formatDecimal(item.reorder_level)} {item.unit}
                            </td>
                            <td>
                              <span className={`status-toggle-btn ${low ? 'casting' : 'completed'}`}>
                                <span className="status-dot" />
                                {low ? 'Reorder soon' : 'In stock'}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="Inventory ledger is empty"
                  text="Add metals, stones, and consumables to track stock levels."
                  icon={Boxes}
                />
              )}
            </section>
          )}

          <footer className="page-footer">
            <span>Casting · InveroSoft</span>
          </footer>
        </div>
      </main>

      {(modal === 'casting' || modal === 'edit-casting') && (
        <CastingModal
          key={modal === 'edit-casting' ? editingCasting?.id : 'new'}
          casting={modal === 'edit-casting' ? editingCasting : null}
          stoneTypes={stoneTypes}
          onClose={() => {
            setModal('')
            setEditingCasting(null)
          }}
          onSaved={async (casting) => {
            await refresh()
            setActive('dashboard')
            showToast(
              modal === 'edit-casting'
                ? `${casting.serial} updated`
                : `${casting.serial} added to your casting register`,
            )
          }}
        />
      )}

      {modal === 'inventory' && (
        <InventoryModal
          onClose={() => setModal('')}
          onSaved={async (item) => {
            await refresh()
            showToast(`${item.name} added to inventory`)
          }}
        />
      )}

      <CastingDrawer
        casting={inspectingCasting}
        onClose={() => setInspectingCasting(null)}
        onEdit={(row) => {
          setEditingCasting(row)
          setModal('edit-casting')
        }}
        onDelete={(row) => setConfirmDelete({ type: 'casting', item: row })}
      />

      {confirmDelete && (
        <ConfirmDialog
          title={
            confirmDelete.type === 'audit-all'
              ? 'Delete all activity?'
              : confirmDelete.type === 'audit'
                ? 'Delete this activity?'
                : confirmDelete.type === 'casting'
              ? `Delete ${confirmDelete.item.serial}?`
              : confirmDelete.type === 'order'
                ? `Delete ${confirmDelete.item.order_number}?`
                : `Delete "${confirmDelete.item.name}"?`
          }
          message={
            confirmDelete.type === 'audit-all'
              ? 'This will permanently remove the entire workshop activity history.'
              : confirmDelete.type === 'audit'
                ? `This will permanently remove “${confirmDelete.item.action}” from the activity history.`
                : confirmDelete.type === 'casting'
              ? `This will permanently remove "${confirmDelete.item.design}" and its stone breakdown.`
              : confirmDelete.type === 'order'
                ? `This will permanently remove the order for ${confirmDelete.item.customer_name || 'this customer'}.`
                : 'This stone type will be removed from the catalog for future castings.'
          }
          busy={deletingBusy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      {confirmLogout && (
        <ConfirmDialog
          title="Logout"
          message="Are you sure you want to logout?"
          confirmLabel="Logout"
          confirmIcon={LogOut}
          dangerTitle
          onCancel={() => setConfirmLogout(false)}
          onConfirm={async () => {
            setConfirmLogout(false)
            await handleSignOut()
          }}
        />
      )}

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        castings={allCastings}
        onNavigate={(id) => selectPage(id)}
        onNewCasting={() => setModal('casting')}
        onInspectCasting={(row) => {
          setActive('dashboard')
          setInspectingCasting(row)
        }}
      />

      {toast && (
        <div className={`toast ${toast.type === 'error' ? 'error' : ''}`} role="status">
          <span className="toast-icon">
            {toast.type === 'error' ? <AlertCircle size={14} /> : <Check size={14} />}
          </span>
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            style={{ marginLeft: 'auto', border: 0, background: 'transparent', color: 'var(--muted)' }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
