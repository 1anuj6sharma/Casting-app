import React, { useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CircleDot,
  ClipboardList,
  Gem,
  LayoutDashboard,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { api, formatDate, formatDecimal } from '../utils'

export function CastingModal({ onClose, onSaved, casting = null, inline = false, stoneTypes = [] }) {
  const [form, setForm] = useState(() =>
    casting
      ? { serial: casting.serial, design: casting.design, gross_weight: formatDecimal(casting.gross_weight) }
      : { serial: '', design: '', gross_weight: '' },
  )
  const [stones, setStones] = useState(() =>
    (casting?.stones || []).map((stone) => ({
      type: stone.type === 'Other' ? 'Other' : stone.type,
      customType: stone.type === 'Other' ? stone.type : '',
      size_mm: String(stone.size_mm ?? ''),
      quantity: String(stone.quantity ?? 1),
      weight: String(stone.weight ?? '0.000'),
    })),
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [designPhoto, setDesignPhoto] = useState(null)
  const [removeDesignPhoto, setRemoveDesignPhoto] = useState(false)
  const [photoPreview, setPhotoPreview] = useState(casting?.photo_url || '')
  const photoInput = useRef(null)

  useEffect(() => {
    if (designPhoto) {
      const previewUrl = URL.createObjectURL(designPhoto)
      setPhotoPreview(previewUrl)
      return () => URL.revokeObjectURL(previewUrl)
    }
    setPhotoPreview(removeDesignPhoto ? '' : casting?.photo_url || '')
    return undefined
  }, [casting?.photo_url, designPhoto, removeDesignPhoto])

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  function addStone() {
    setStones((current) =>
      current.length < 100
        ? [...current, { type: '', customType: '', size_mm: '', quantity: '1', weight: '0.000' }]
        : current,
    )
  }

  function stoneName(stone) {
    return stone.type === 'Other' ? stone.customType.trim() : stone.type
  }

  function removeStone(index) {
    setStones((current) => current.filter((_, stoneIndex) => stoneIndex !== index))
  }

  function changeStone(index, key, value) {
    setStones((current) =>
      current.map((stone, stoneIndex) => (stoneIndex === index ? { ...stone, [key]: value } : stone)),
    )
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    if (stones.length > 100) {
      setError('You can add up to 100 stone types.')
      setSaving(false)
      return
    }
    if (
      stones.some(
        (stone) =>
          !stoneName(stone) ||
          !stone.quantity ||
          !Number.isInteger(Number(stone.quantity)) ||
          Number(stone.quantity) < 1 ||
          stone.weight === '' ||
          !Number.isFinite(Number(stone.weight)) ||
          Number(stone.weight) < 0,
      )
    ) {
      setError('Enter a stone name, positive piece count, and valid weight for every row.')
      setSaving(false)
      return
    }
    const stoneQuantity = stones.reduce((total, stone) => total + Number(stone.quantity), 0)
    const stoneWeight = stones.reduce((total, stone) => total + (Number(stone.weight) || 0), 0)
    const payload = new FormData()
    Object.entries(form).forEach(([key, value]) => payload.append(key, value ?? ''))
    payload.append('stone_count', String(stoneQuantity))
    payload.append('stone_weight', stoneWeight.toFixed(3))
    payload.append('stones', JSON.stringify(stones.map((stone) => ({
        type: stoneName(stone),
        size_mm: stone.size_mm || '',
        quantity: stone.quantity,
        weight: stone.weight || '0.000',
      }))))
    if (designPhoto) payload.append('design_photo', designPhoto)
    if (removeDesignPhoto) payload.append('remove_design_photo', 'true')
    try {
      const data = await api(casting ? `/castings/${casting.id}/` : '/castings/', {
        method: casting ? 'PATCH' : 'POST',
        body: payload,
      })
      onSaved(data.casting)
      onClose()
    } catch (err) {
      setError(
        err.message.includes('fetch')
          ? 'Django API unavailable. Start the backend to save this casting.'
          : err.message,
      )
    } finally {
      setSaving(false)
    }
  }

  const totalPieces = stones.reduce((total, stone) => total + (Number(stone.quantity) || 0), 0)

  return (
    <div
      className={`modal-backdrop ${inline ? 'modal-inline' : ''}`}
      onMouseDown={(event) => !inline && event.target === event.currentTarget && onClose()}
    >
      <section
        className={`modal-card ${inline ? 'casting-inline-card' : ''}`}
        role={inline ? 'region' : 'dialog'}
        aria-modal={inline ? undefined : true}
        aria-labelledby="modal-title"
      >
        <div className="modal-top">
          <div>
            <h2 id="modal-title">{casting ? `Edit ${casting.serial}` : 'Create new casting'}</h2>
            {casting && <p>Update design details, weight, and stone setup.</p>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label={inline ? 'Back to dashboard' : 'Close'}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="casting-form">
          <div className="full-field design-photo-field">
            <input
              ref={photoInput}
              className="design-photo-input"
              type="file"
              accept="image/*"
              aria-label="Choose design photo"
            onChange={(event) => {
              setDesignPhoto(event.target.files?.[0] || null)
              setRemoveDesignPhoto(false)
            }}
            />
            {photoPreview ? (
              <div className="design-photo-preview">
                <img src={photoPreview} alt="Design photo preview" />
                <button
                  type="button"
                  className="design-photo-remove"
                  aria-label="Remove design photo"
                  title="Remove photo"
                  onClick={() => {
                    setDesignPhoto(null)
                    setRemoveDesignPhoto(Boolean(casting?.photo_url))
                    if (photoInput.current) photoInput.current.value = ''
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <button type="button" className="btn-secondary design-photo-button" onClick={() => photoInput.current?.click()}>
                <Plus size={14} /> {casting?.photo_url && !removeDesignPhoto ? 'Change Design Photo' : 'Design Photo'}
              </button>
            )}
          </div>
          <label>
            Serial number
            <input
              name="serial"
              placeholder="Auto-generated if blank"
              value={form.serial || ''}
              onChange={change}
              maxLength={32}
            />
          </label>
          <label>
            Gross weight (g)
            <input
              name="gross_weight"
              type="number"
              min="0.001"
              step="0.001"
              placeholder="0.000"
              value={form.gross_weight}
              onChange={change}
              required
            />
          </label>
          <label className="full-field">
            Design name
            <input
              autoFocus
              name="design"
              placeholder="e.g. Antique lotus pendant"
              value={form.design}
              onChange={change}
              required
            />
          </label>

          <div className="full-field stone-controls">
            <div>
              <strong>Stone Setup</strong>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>
                Used to automatically calculate stone requirements in customer orders.
              </span>
            </div>
            <button
              className="btn-secondary"
              type="button"
              onClick={addStone}
              disabled={stones.length >= 100}
            >
              <Plus size={14} /> Add stone
            </button>
          </div>

          {stones.length > 0 && (
            <div className="full-field stone-entry-list">
              <div className="stone-entry-heading">
                <span />
                <span>Stone type</span>
                <span>Size (mm)</span>
                <span>Pieces</span>
                <span />
              </div>
              {stones.map((stone, index) => (
                <div className="stone-entry-row" key={index}>
                  <span className="stone-row-number">{String(index + 1).padStart(2, '0')}</span>
                  <div className="stone-name-field">
                    <select
                      aria-label={`Stone ${index + 1} name`}
                      value={stone.type}
                      onChange={(event) => changeStone(index, 'type', event.target.value)}
                      required
                    >
                      <option value="">Choose a stone</option>
                      {stone.type && !stoneTypes.includes(stone.type) && stone.type !== 'Other' && (
                        <option value={stone.type}>{stone.type}</option>
                      )}
                      {stoneTypes.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                      <option>Other</option>
                    </select>
                    {stone.type === 'Other' && (
                      <input
                        aria-label={`Stone ${index + 1} custom name`}
                        placeholder="Enter custom stone name"
                        value={stone.customType}
                        onChange={(event) => changeStone(index, 'customType', event.target.value)}
                        required
                      />
                    )}
                  </div>
                  <input
                    aria-label={`Stone ${index + 1} size in millimeters`}
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="mm"
                    value={stone.size_mm}
                    onChange={(event) => changeStone(index, 'size_mm', event.target.value)}
                  />
                  <input
                    aria-label={`Stone ${index + 1} pieces`}
                    type="number"
                    min="1"
                    step="1"
                    value={stone.quantity}
                    onChange={(event) => changeStone(index, 'quantity', event.target.value)}
                    required
                  />
                  <button
                    className="stone-remove-button"
                    type="button"
                    onClick={() => removeStone(index)}
                    aria-label={`Delete stone ${index + 1}`}
                    title="Delete stone"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <div className="stone-total">
                <span>
                  {stones.length} stone row{stones.length === 1 ? '' : 's'}
                </span>
                <span>
                  Total pieces: <strong>{totalPieces} pcs</strong>
                </span>
              </div>
            </div>
          )}

          {error && <p className="form-error full-field">{error}</p>}

          <div className="form-footer full-field">
            <span>
              <CircleDot size={13} /> Serial assigned automatically if left blank
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button className="btn-primary" disabled={saving}>
                {saving ? 'Saving…' : casting ? 'Save changes' : 'Create casting'}
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

export function InventoryModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', category: 'Metal', quantity: '', unit: 'g', reorder_level: '0' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      onSaved(await api('/inventory/', { method: 'POST', body: JSON.stringify(form) }))
      onClose()
    } catch (err) {
      setError(err.message.includes('fetch') ? 'Start the Django API to save inventory.' : err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true">
        <div className="modal-top">
          <div>
            <span className="eyebrow">Stock Register</span>
            <h2>Add inventory item</h2>
            <p>Track metals, stones, and consumables with reorder alerts.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit} className="casting-form">
          <label className="full-field">
            Item name
            <input autoFocus name="name" placeholder="e.g. 22K casting gold" value={form.name} onChange={change} required />
          </label>
          <label>
            Category
            <select name="category" value={form.category} onChange={change}>
              <option>Metal</option>
              <option>Stone</option>
              <option>Consumable</option>
              <option>Other</option>
            </select>
          </label>
          <label>
            Quantity
            <input name="quantity" type="number" min="0" step="0.001" value={form.quantity} onChange={change} required />
          </label>
          <label>
            Unit
            <input name="unit" value={form.unit} onChange={change} required />
          </label>
          <label>
            Reorder level
            <input name="reorder_level" type="number" min="0" step="0.001" value={form.reorder_level} onChange={change} />
          </label>
          {error && <p className="form-error full-field">{error}</p>}
          <div className="form-footer full-field">
            <span>Stock status updates automatically</span>
            <button className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Add to inventory'}
              <ArrowUpRight size={15} />
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export function CastingDrawer({ casting, onClose, onEdit, onDelete }) {
  useEffect(() => {
    if (!casting) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [casting, onClose])

  if (!casting) return null

  const stones = casting.stones || []
  const totalStones = stones.length
    ? stones.reduce((sum, stone) => sum + Number(stone.quantity ?? 1), 0)
    : Number(casting.stone_count) || 0

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label={`Details for ${casting.serial}`}>
        <div className="drawer-header">
          <div>
            <span className="eyebrow mono">{casting.serial}</span>
            <h2>{casting.design}</h2>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>
              Created {formatDate(casting.created_at, true)}
            </p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {casting.photo_url && (
            <div className="drawer-design-photo-wrap">
              <img className="drawer-design-photo" src={casting.photo_url} alt={`${casting.design} design`} />
            </div>
          )}
          <div className="drawer-stat-grid">
            <div className="drawer-stat">
              <span>Gross Weight</span>
              <strong className="mono">{formatDecimal(casting.gross_weight)} g</strong>
            </div>
            <div className="drawer-stat">
              <span>Total Stones</span>
              <strong className="mono">{totalStones} pcs</strong>
            </div>
          </div>

          <div>
            <h3 className="drawer-section-title">Stone Requirements Breakdown</h3>
            {stones.length ? (
              <div className="drawer-stone-list">
                {stones.map((stone, idx) => (
                  <div className="drawer-stone-row" key={stone.id ?? idx}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <Gem size={14} style={{ color: 'var(--brand)' }} />
                      <span>{stone.type}</span>
                    </div>
                    <strong>{stone.quantity ?? 1} pcs</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: 16, border: '1px dashed var(--border-strong)', borderRadius: 10, color: 'var(--muted)', fontSize: 12.5, textAlign: 'center' }}>
                Plain piece — no stones assigned to this design.
              </div>
            )}
          </div>
        </div>

        <div className="drawer-footer">
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1 }}
            onClick={() => {
              onClose()
              onEdit(casting)
            }}
          >
            <Pencil size={14} /> Edit casting
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              onClose()
              onDelete(casting)
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </aside>
    </div>
  )
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', confirmIcon: ConfirmIcon = Trash2, dangerTitle = false, onCancel, onConfirm, busy = false }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !busy && onCancel()}>
      <section className="modal-card" style={{ width: 'min(100%, 420px)' }} role="alertdialog" aria-modal="true">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 13 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'var(--danger-soft)',
              color: 'var(--danger)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 16.5, fontWeight: 700, color: dangerTitle ? 'var(--danger)' : 'var(--ink)' }}>{title}</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>{message}</p>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 22 }}>
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={busy}>
            <ConfirmIcon size={14} /> {busy ? 'Deleting…' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}

export function CommandPalette({ open, onClose, castings, onNavigate, onNewCasting, onInspectCasting }) {
  const [term, setTerm] = useState('')

  useEffect(() => {
    if (!open) setTerm('')
  }, [open])

  if (!open) return null

  const normalized = term.trim().toLowerCase()
  const quickActions = [
    { id: 'new-casting', label: 'Create new casting', icon: Plus, run: () => onNewCasting() },
    { id: 'go-dashboard', label: 'Go to Dashboard', icon: LayoutDashboard, run: () => onNavigate('dashboard') },
    { id: 'go-stones', label: 'Go to Stones', icon: Gem, run: () => onNavigate('stones') },
    { id: 'go-new', label: 'Go to Castings', icon: Plus, run: () => onNavigate('new') },
    { id: 'go-order', label: 'Go to Orders', icon: ClipboardList, run: () => onNavigate('order') },
    { id: 'go-orders', label: 'Create new order', icon: ClipboardList, run: () => onNavigate('orders') },
    { id: 'go-audit', label: 'Open activity log', icon: Activity, run: () => onNavigate('audit') },
  ].filter((item) => !normalized || item.label.toLowerCase().includes(normalized))

  const matchedCastings = castings
    .filter((c) => !normalized || `${c.serial} ${c.design}`.toLowerCase().includes(normalized))
    .slice(0, 6)

  return (
    <div className="cmd-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="cmd-card" role="dialog" aria-modal="true" aria-label="Quick command palette">
        <div className="cmd-input-wrap">
          <Search size={17} />
          <input
            autoFocus
            placeholder="Search castings by serial/design, or jump to a page…"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && onClose()}
          />
          <button type="button" className="cmd-close" onClick={onClose} aria-label="Close search">
            <X size={15} />
          </button>
        </div>

        <div className="cmd-list">
          {quickActions.length > 0 && (
            <>
              <div className="cmd-group-label">Quick Actions & Pages</div>
              {quickActions.map((action) => {
                const Icon = action.icon
                return (
                  <button
                    key={action.id}
                    type="button"
                    className="cmd-item"
                    onClick={() => {
                      action.run()
                      onClose()
                    }}
                  >
                    <span className="cmd-item-left">
                      <Icon size={15} />
                      <span>{action.label}</span>
                    </span>
                    <ArrowRight size={14} />
                  </button>
                )
              })}
            </>
          )}

          {matchedCastings.length > 0 && (
            <>
              <div className="cmd-group-label" style={{ marginTop: 6 }}>
                Castings
              </div>
              {matchedCastings.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onInspectCasting(row)
                    onClose()
                  }}
                >
                  <span className="cmd-item-left">
                    <span className="mono" style={{ color: 'var(--brand)', fontWeight: 700, fontSize: 12 }}>
                      {row.serial}
                    </span>
                    <span>{row.design}</span>
                  </span>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {formatDecimal(row.gross_weight)} g
                  </span>
                </button>
              ))}
            </>
          )}

          {!quickActions.length && !matchedCastings.length && (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
              No matching pages or castings for "{term}"
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
