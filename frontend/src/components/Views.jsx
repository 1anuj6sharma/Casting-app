import React, { useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Gem,
  Package,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { api, formatDate, formatDecimal, formatRelativeTime } from '../utils'

export function EmptyState({ title, text, icon: Icon = Package, action = null }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <Icon size={24} strokeWidth={1.7} />
      </div>
      <strong>{title}</strong>
      <span>{text}</span>
      {action}
    </div>
  )
}

export function StoneManager({ stones, castings = [], onAdded, onRequestDelete }) {
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const usageMap = useMemo(() => {
    const counts = {}
    castings.forEach((casting) => {
      const seenInCasting = new Set()
      ;(casting.stones || []).forEach((s) => {
        const key = (s.type || '').toLowerCase()
        if (key && !seenInCasting.has(key)) {
          seenInCasting.add(key)
          counts[key] = (counts[key] || 0) + 1
        }
      })
    })
    return counts
  }, [castings])

  const filteredStones = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return stones
    return stones.filter((stone) => stone.name.toLowerCase().includes(term))
  }, [stones, search])

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const result = await api('/stones/', { method: 'POST', body: JSON.stringify({ name }) })
      setName('')
      await onAdded(result.stone_type)
    } catch (err) {
      setError(
        err.message.includes('fetch')
          ? 'Django API unavailable. Start the backend to save stone types.'
          : err.message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stone-manager">
      <div className="stone-manager-top">
        <form className="stone-manager-form" onSubmit={submit}>
          <label htmlFor="stone-type-name">Add a new stone type to catalog</label>
          <div className="stone-manager-form-row">
            <input
              id="stone-type-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Diamond, Ruby, Emerald, Pearl…"
              maxLength={80}
              required
            />
            <button className="btn-primary" disabled={saving}>
              <Plus size={15} /> {saving ? 'Saving…' : 'Add stone'}
            </button>
          </div>
          {error && <p className="form-error">{error}</p>}
        </form>

        <label className="search-field" style={{ alignSelf: 'flex-end' }}>
          <Search size={15} />
          <input
            placeholder="Filter stone catalog…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>

      <div className="stone-manager-list-heading">
        <div>
          <h3>Available stone types</h3>
        </div>
        <span className="nav-badge" style={{ marginLeft: 0 }}>
          {filteredStones.length} type{filteredStones.length === 1 ? '' : 's'}
        </span>
      </div>

      {filteredStones.length ? (
        <div className="stone-type-grid">
          {filteredStones.map((stone) => {
            const usedCount = usageMap[stone.name.toLowerCase()] || 0
            return (
              <article className="stone-type-card" key={stone.id}>
                <div className="stone-type-icon">
                  <Gem size={17} />
                </div>
                <div className="stone-type-info">
                  <strong>{stone.name}</strong>
                  <span>
                    {usedCount} casting{usedCount === 1 ? '' : 's'} using
                  </span>
                </div>
                <button
                  className="action-icon-btn danger"
                  type="button"
                  onClick={() => onRequestDelete(stone)}
                  aria-label={`Delete ${stone.name}`}
                  title="Delete stone type"
                >
                  <Trash2 size={14} />
                </button>
              </article>
            )
          })}
        </div>
      ) : (
        <EmptyState
          title={stones.length ? 'No matching stones' : 'No stone types yet'}
          text={
            stones.length
              ? `No stone types match "${search}".`
              : 'Add your first stone type above so it appears in the New casting form.'
          }
          icon={Gem}
        />
      )}
    </div>
  )
}

export function NewOrderForm({ castings, onSaved }) {
  const [customerName, setCustomerName] = useState('')
  const [lines, setLines] = useState([{ casting_id: '', weight_per_piece: '' }])
  const [sameWeightForAll, setSameWeightForAll] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function updateLine(index, key, value) {
    setLines((current) => {
      if (sameWeightForAll && key === 'weight_per_piece' && index === 0) {
        return current.map((line) => ({ ...line, weight_per_piece: value }))
      }
      return current.map((line, lineIndex) => (lineIndex === index ? { ...line, [key]: value } : line))
    })
  }

  function selectCasting(index, castingId) {
    const casting = castings.find((item) => String(item.id) === castingId)
    setLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index
          ? {
              ...line,
              casting_id: castingId,
              weight_per_piece: sameWeightForAll
                ? current[0].weight_per_piece
                : casting
                  ? formatDecimal(casting.gross_weight)
                  : '',
            }
          : line,
      ),
    )
  }

  function addLine() {
    setLines((current) => [
      ...current,
      { casting_id: '', weight_per_piece: sameWeightForAll ? current[0].weight_per_piece : '' },
    ])
  }

  function toggleSameWeight(checked) {
    setSameWeightForAll(checked)
    if (checked) {
      setLines((current) => current.map((line) => ({ ...line, weight_per_piece: current[0].weight_per_piece })))
    }
  }

  function removeLine(index) {
    setLines((current) =>
      current.length === 1
        ? [{ casting_id: '', weight_per_piece: '' }]
        : current.filter((_, lineIndex) => lineIndex !== index),
    )
  }

  const selectedCastings = lines
    .map((line) => ({
      line,
      casting: castings.find((item) => String(item.id) === line.casting_id),
    }))
    .filter((entry) => entry.casting)

  function requiredStones(casting, weight) {
    const baseWeight = Number(casting.gross_weight)
    const requestedWeight = Number(weight || casting.gross_weight)
    return (casting.stones || [])
      .map((stone) => ({
        type: stone.type,
        quantity:
          baseWeight > 0 ? Math.round((Number(stone.quantity) * requestedWeight) / baseWeight) : 0,
      }))
      .filter((stone) => stone.quantity > 0)
  }

  const stoneRequirements = Array.from(
    new Set(
      selectedCastings.flatMap(({ line, casting }) =>
        requiredStones(casting, line.weight_per_piece).map((stone) => stone.type),
      ),
    ),
  ).map((type) => {
    const castingsUsingStone = selectedCastings
      .map(({ line, casting }) => ({
        casting,
        quantity:
          requiredStones(casting, line.weight_per_piece).find((stone) => stone.type === type)
            ?.quantity || 0,
      }))
      .filter((entry) => entry.quantity > 0)
    return {
      type,
      castings: castingsUsingStone,
      quantity: castingsUsingStone.reduce((sum, entry) => sum + entry.quantity, 0),
    }
  })

  const totalRequiredStones = stoneRequirements.reduce((sum, stone) => sum + stone.quantity, 0)
  const totalOrderWeight = selectedCastings.reduce(
    (sum, { line }) => sum + (Number(line.weight_per_piece) || 0),
    0,
  )

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const items = lines.map((line) => ({
      casting_id: line.casting_id,
      quantity: 1,
      weight_per_piece: line.weight_per_piece,
    }))
    if (items.some((item) => !item.casting_id)) {
      setError('Select a casting for every order row.')
      setSaving(false)
      return
    }
    if (new Set(items.map((item) => item.casting_id)).size !== items.length) {
      setError('Each casting can only be added once per order.')
      setSaving(false)
      return
    }
    if (
      items.some(
        (item) =>
          !Number.isFinite(Number(item.weight_per_piece)) || Number(item.weight_per_piece) <= 0,
      )
    ) {
      setError('Enter a weight greater than zero for every casting.')
      setSaving(false)
      return
    }
    try {
      const result = await api('/orders/', {
        method: 'POST',
        body: JSON.stringify({ customer_name: customerName, items }),
      })
      setCustomerName('')
      setLines([{ casting_id: '', weight_per_piece: '' }])
      onSaved(result.order)
    } catch (err) {
      setError(
        err.message.includes('fetch')
          ? 'Django API unavailable. Start the backend to save this order.'
          : err.message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="order-builder-grid" onSubmit={submit}>
      <div className="order-builder-card">
        <div className="order-field-group">
          <label htmlFor="order-customer-name">Customer name</label>
          <input
            id="order-customer-name"
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            placeholder="e.g. Meera Jewellers"
            required
            maxLength={120}
          />
        </div>

        <div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={sameWeightForAll}
              onChange={(event) => toggleSameWeight(event.target.checked)}
            />
            Same target weight for all castings
          </label>
          <div className="order-lines-heading" style={{ marginBottom: 8 }}>
            <span>Casting design</span>
            <span>Target weight (g)</span>
            <span />
          </div>
          <div className="order-casting-list">
            {castings.length ? (
              lines.map((line, index) => (
                <div className="order-line" key={index}>
                  <select
                    aria-label={`Casting ${index + 1}`}
                    value={line.casting_id}
                    onChange={(event) => selectCasting(index, event.target.value)}
                    required
                  >
                    <option value="">Select a casting design…</option>
                    {castings.map((option) => (
                      <option
                        key={option.id}
                        value={option.id}
                        disabled={lines.some(
                          (other, otherIndex) =>
                            otherIndex !== index && other.casting_id === String(option.id),
                        )}
                      >
                        {option.serial} · {option.design} ({formatDecimal(option.gross_weight)} g)
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Weight in grams"
                    type="number"
                    min="0.001"
                    step="0.001"
                    placeholder="0.000"
                    value={line.weight_per_piece}
                    onChange={(event) => updateLine(index, 'weight_per_piece', event.target.value)}
                    readOnly={sameWeightForAll && index > 0}
                    required
                  />
                  <button
                    className="stone-remove-button"
                    type="button"
                    aria-label="Remove casting"
                    onClick={() => removeLine(index)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))
            ) : (
              <EmptyState
                title="No castings available"
                text="Create a casting design before building a customer order."
                icon={Package}
              />
            )}
          </div>
        </div>

        {castings.length > 0 && (
          <div>
            <button className="btn-secondary" type="button" onClick={addLine}>
              <Plus size={14} /> Add another casting
            </button>
          </div>
        )}

        {error && <p className="form-error">{error}</p>}

        <div className="form-footer" style={{ marginTop: 'auto' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setCustomerName('')
              setLines([{ casting_id: '', weight_per_piece: '' }])
              setError('')
            }}
          >
            Clear form
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={saving || !castings.length}
          >
            {saving ? 'Saving order…' : 'Save customer order'}
            <ArrowUpRight size={15} />
          </button>
        </div>
      </div>

      <aside className="order-preview-panel">
        <div className="order-preview-header">
          <h3>
            <Gem size={15} style={{ color: 'var(--brand)' }} /> Live Stone Calculator
          </h3>
          {selectedCastings.length > 0 && (
            <span className="nav-badge mono" style={{ marginLeft: 0 }}>
              {formatDecimal(totalOrderWeight)} g total
            </span>
          )}
        </div>

        {selectedCastings.length > 0 ? (
          <>
            {stoneRequirements.length ? (
              <div className="saved-stone-table" style={{ background: '#fff' }}>
                <div className="saved-stone-table-head">
                  <span>Stone</span>
                  <span>Qty</span>
                  <span>Breakdown</span>
                </div>
                {stoneRequirements.map((stone) => (
                  <div className="saved-stone-table-row" key={stone.type}>
                    <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{stone.type}</span>
                    <strong>{stone.quantity} pcs</strong>
                    <div className="saved-stone-by-casting">
                      {stone.castings.map(({ casting, quantity }) => (
                        <span key={casting.id}>
                          <b>{casting.design}</b>
                          <small>{quantity}</small>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: 14, border: '1px dashed var(--border-strong)', borderRadius: 9, background: '#fff', color: 'var(--muted)', fontSize: 12.5 }}>
                No stones required at the selected weights.
              </div>
            )}

            <div className="saved-stone-total">
              <span>
                {stoneRequirements.length} stone type{stoneRequirements.length === 1 ? '' : 's'}
              </span>
              <strong>
                Total stones <b>{totalRequiredStones}</b>
              </strong>
            </div>
          </>
        ) : (
          <div style={{ padding: '26px 14px', textAlign: 'center', color: 'var(--muted)', fontSize: 12.5, border: '1px dashed var(--border-strong)', borderRadius: 10, background: '#fff' }}>
            Select one or more castings on the left to preview scaled stone requirements live.
          </div>
        )}
      </aside>
    </form>
  )
}

export function OrderRegister({
  orders,
  statusFilter = 'all',
  onStatusFilterChange,
  onStatusToggle,
  updatingOrderId = null,
  onRequestDelete,
  onCreateNew,
}) {
  const [query, setQuery] = useState('')
  const [printingTarget, setPrintingTarget] = useState(null)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const fromRef = useRef(null)
  const toRef = useRef(null)

  const orderCounts = useMemo(() => {
    const completed = orders.filter((order) => order.status === 'Completed').length
    return {
      all: orders.length,
      pending: orders.length - completed,
      completed,
    }
  }, [orders])

  const filteredOrders = useMemo(() => {
    const term = query.trim().toLowerCase()
    return orders.filter((order) => {
      const orderStatus = order.status || 'Pending'
      const statusMatches =
        statusFilter === 'all' ||
        (statusFilter === 'completed' && orderStatus === 'Completed') ||
        (statusFilter === 'pending' && orderStatus !== 'Completed')
      const textMatches =
        !term ||
        `${order.customer_name || ''} ${order.order_number || ''}`.toLowerCase().includes(term)
      const created = new Date(order.created_at)
      const orderDate = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`
      return (
        statusMatches &&
        textMatches &&
        (!dateFrom || orderDate >= dateFrom) &&
        (!dateTo || orderDate <= dateTo)
      )
    })
  }, [orders, statusFilter, query, dateFrom, dateTo])

  function printSingleCasting(orderId, castingId) {
    setPrintingTarget({ orderId, castingId })
    requestAnimationFrame(() => {
      window.print()
      setPrintingTarget(null)
    })
  }

  return (
    <>
      <div className="panel-heading orders-panel-heading">
        <div className="orders-top-row">
          <div className="section-title-wrap">
            <div className="section-icon">
              <ClipboardList size={18} />
            </div>
            <div>
              <h2>Orders</h2>
            </div>
          </div>
          <button type="button" className="btn-primary orders-new-button" onClick={onCreateNew}>
            <Plus size={15} /> New Order
          </button>
        </div>

        <div className="table-controls orders-controls-row">
          <div className="orders-filter-row">
          <div className="segmented-tabs" role="tablist" aria-label="Filter orders by status">
            {[
              { id: 'all', label: 'All', count: orderCounts.all },
              { id: 'pending', label: 'Pending', count: orderCounts.pending },
              { id: 'completed', label: 'Completed', count: orderCounts.completed },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`seg-tab ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => onStatusFilterChange?.(tab.id)}
              >
                {tab.label}
                <span className="seg-count">{tab.count}</span>
              </button>
            ))}
          </div>

          <button type="button" className="icon-button orders-print-button" onClick={() => window.print()} title="Print orders" aria-label="Print orders">
            <Printer size={15} />
          </button>
          </div>

          <div className="orders-search-date-row">
          <label className="search-field orders-search-field" style={{ width: 165 }}>
            <Search size={15} />
            <input
              aria-label="Search orders by customer or order number"
              placeholder="Search customer…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <div className="order-date-range orders-date-range">
            <label>
              <span>From</span>
              <input
                ref={fromRef}
                type="date"
                aria-label="Filter orders from date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </label>
            <span style={{ color: 'var(--muted-light)' }}>–</span>
            <label>
              <span>To</span>
              <input
                ref={toRef}
                type="date"
                aria-label="Filter orders to date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </label>
          </div>
          </div>

        </div>
      </div>

      {!orders.length ? (
        <EmptyState
          title="No orders yet"
          text="Create your first customer order to calculate and record scaled stone requirements."
          icon={ClipboardList}
          action={
            <button type="button" className="btn-primary" style={{ marginTop: 8 }} onClick={onCreateNew}>
              <Plus size={15} /> New Order
            </button>
          }
        />
      ) : !filteredOrders.length ? (
        <EmptyState
          title="No matching orders"
          text="Try changing the status filter, date range, or customer search."
          icon={Search}
        />
      ) : (
        <div className={`saved-order-list ${printingTarget ? 'printing-single-order' : ''}`}>
          {filteredOrders.map((order) => {
            const sortedItems = [...(order.items || [])].sort((a, b) =>
              String(a.serial || '').localeCompare(String(b.serial || ''), undefined, {
                numeric: true,
                sensitivity: 'base',
              }),
            )
            const isPrintingOrder = printingTarget?.orderId === order.id
            const selectedPrintItem = isPrintingOrder
              ? sortedItems.find((item) => item.casting_id === printingTarget.castingId)
              : null
            const displayStones = selectedPrintItem ? selectedPrintItem.stones || [] : order.stone_totals
            const totalStones = displayStones.reduce((sum, stone) => sum + stone.quantity, 0)
            const isCompleted = order.status === 'Completed'
            const isUpdating = updatingOrderId === order.id
            return (
              <article className={`saved-order ${isPrintingOrder ? 'print-target' : ''}`} key={order.id}>
                <div className="saved-order-heading">
                  <div className="saved-order-meta">
                    <span className="saved-order-number">{order.order_number}</span>
                    <span className={`order-status-pill ${isCompleted ? 'completed' : 'pending'}`}>
                      <span className="status-dot" />
                      {isCompleted ? 'Completed' : 'Pending'}
                    </span>
                    <div className="saved-order-customer">
                      <strong>{order.customer_name || 'Customer not specified'}</strong>
                      <span>
                        {selectedPrintItem ? '1 casting' : `${order.items.length} casting${order.items.length === 1 ? '' : 's'}`} ·{' '}
                        <span className="mono">{formatDecimal(selectedPrintItem?.weight_total || order.weight_total)} g</span> total weight
                      </span>
                    </div>
                  </div>
                  <div className="saved-order-actions">
                    {sortedItems[0] && (
                      <button
                        className="action-icon-btn"
                        type="button"
                        onClick={() => printSingleCasting(order.id, sortedItems[0].casting_id)}
                        aria-label={`Print casting ${sortedItems[0].serial}`}
                        title="Print casting"
                      >
                        <Printer size={14} />
                      </button>
                    )}
                    <span className="date-pill" style={{ height: 32, fontSize: 11.5 }}>
                      <CalendarDays size={13} />
                      {formatDate(order.created_at)}
                    </span>
                    {isCompleted ? (
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: 32, fontSize: 12 }}
                        disabled={isUpdating}
                        onClick={() => onStatusToggle(order, 'Pending')}
                        title="Move back to Pending"
                      >
                        <RotateCcw size={13} /> {isUpdating ? 'Updating…' : 'Mark Pending'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-complete"
                        disabled={isUpdating}
                        onClick={() => onStatusToggle(order, 'Completed')}
                      >
                        <CheckCircle2 size={14} /> {isUpdating ? 'Completing…' : 'Mark as Complete'}
                      </button>
                    )}
                    <button
                      className="action-icon-btn danger"
                      type="button"
                      onClick={() => onRequestDelete(order)}
                      aria-label={`Delete order ${order.order_number}`}
                      title="Delete order"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <section className="saved-stone-requirements">
                  {sortedItems.length > 0 && (
                    <div className="order-items-strip">
                      <span className="order-items-label">Castings</span>
                      {sortedItems.map((item) => (
                        <div className={`order-item-pill ${selectedPrintItem?.casting_id === item.casting_id ? 'print-target-item' : ''}`} key={item.casting_id}>
                          <span className="order-item-serial">{item.serial}</span>
                          <strong>{item.design}</strong>
                          <span className="order-item-weight">
                            {formatDecimal(item.weight_total || item.weight_per_piece)} g
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {displayStones.length ? (
                    <div className="saved-stone-table">
                      <div className="saved-stone-table-head">
                        <span>Stone Type</span>
                        <span>Pieces</span>
                        <span>Casting Breakdown</span>
                      </div>
                      {displayStones.map((stone) => (
                        <div className="saved-stone-table-row" key={stone.type}>
                          <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{stone.type}</span>
                          <strong>{stone.quantity} pcs</strong>
                          <div className="saved-stone-by-casting">
                            {(selectedPrintItem ? [selectedPrintItem] : sortedItems).map((item) => {
                              const used =
                                item.stones?.find((entry) => entry.type === stone.type)?.quantity || 0
                              return (
                                used > 0 && (
                                  <span key={item.casting_id}>
                                    <b>{item.design}</b>
                                    <small>{used} pcs</small>
                                  </span>
                                )
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12.5 }}>
                      No casting stone details recorded for this order.
                    </p>
                  )}

                  <div className="saved-stone-total">
                    <span>
                      {displayStones.length} stone type{displayStones.length === 1 ? '' : 's'}
                    </span>
                    <strong>
                      Total stones <b>{totalStones}</b>
                    </strong>
                  </div>
                </section>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}

export function AuditTimeline({ entries, onDeleteAll, onDeleteEntry }) {
  const [filter, setFilter] = useState('all')

  const filtered = useMemo(() => {
    if (filter === 'all') return entries
    return entries.filter((entry) => entry.action.toLowerCase().includes(filter))
  }, [entries, filter])

  return (
    <>
      <div className="panel-heading">
        <div className="section-title-wrap">
          <div className="section-icon">
            <Activity size={18} />
          </div>
          <div>
            <h2>Workshop activity log</h2>
            <p className="panel-caption">Automatic audit trail of castings, stones, and orders</p>
          </div>
        </div>
        <div className="table-controls">
          <div className="segmented-tabs">
            {[
              { id: 'all', label: 'All' },
              { id: 'created', label: 'Created' },
              { id: 'updated', label: 'Updated' },
              { id: 'deleted', label: 'Deleted' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`seg-tab ${filter === tab.id ? 'active' : ''}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn-danger" onClick={onDeleteAll} disabled={!entries.length}>
            <Trash2 size={14} /> Delete All
          </button>
        </div>
      </div>

      {filtered.length ? (
        <div className="audit-list">
          {filtered.map((entry) => {
            const lower = entry.action.toLowerCase()
            const kind = lower.includes('delete')
              ? 'deleted'
              : lower.includes('update')
                ? 'updated'
                : 'created'
            const Icon = kind === 'deleted' ? Trash2 : kind === 'updated' ? Pencil : Check
            return (
              <div className="audit-entry" key={entry.id}>
                <div className={`audit-icon ${kind}`}>
                  <Icon size={15} />
                </div>
                <div className="audit-text">
                  <strong>{entry.action}</strong>
                  <span>{entry.detail || 'Workshop record updated'}</span>
                </div>
                <time title={formatDate(entry.created_at, true)}>
                  {formatRelativeTime(entry.created_at)}
                </time>
                <button type="button" className="action-icon-btn danger audit-delete" aria-label={`Delete ${entry.action} activity`} title="Delete activity" onClick={() => onDeleteEntry(entry)}>
                  <Trash2 size={14} />
                </button>
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          title="No activity recorded"
          text="Castings, orders, and stone changes will appear in this timeline automatically."
          icon={Activity}
        />
      )}
    </>
  )
}
