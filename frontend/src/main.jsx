import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Activity, ArrowUpRight, Boxes, CalendarDays, Check, CircleDot, Clock3, ClipboardList, Gem, LayoutDashboard, Menu, Package, Pencil, Plus, Search, Sparkles, Tag, Trash2, X } from 'lucide-react'
import './styles.css'

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const fallbackRows = [
  { id: '1', serial: 'CST-2026-0042', design: 'Temple ring', gross_weight: '18.450', stone_count: 13, stone_weight: '1.230', status: 'Casting', created_at: new Date().toISOString() },
  { id: '2', serial: 'CST-2026-0041', design: 'Floral pendant', gross_weight: '9.120', stone_count: 8, stone_weight: '0.400', status: 'Casting', created_at: new Date().toISOString() },
  { id: '3', serial: 'CST-2026-0040', design: 'Plain bangle', gross_weight: '32.800', stone_count: 0, stone_weight: '0.000', status: 'Completed', created_at: new Date().toISOString() },
  { id: '4', serial: 'CST-2026-0039', design: 'Stud earrings', gross_weight: '4.260', stone_count: 2, stone_weight: '0.300', status: 'Completed', created_at: new Date().toISOString() },
]

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'stones', label: 'Stones', icon: Gem },
  { id: 'new', label: 'New casting', icon: Plus },
  { id: 'order', label: 'Order', icon: ClipboardList },
]
async function api(path, options) {
  const response = await fetch(`${API}${path}`, { headers: { 'Content-Type': 'application/json', ...options?.headers }, ...options })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Could not reach the casting service.')
  return data
}

function formatDecimal(value, maximumFractionDigits = 3) {
  const number = Number(value)
  return Number.isFinite(number) ? new Intl.NumberFormat('en-IN', { useGrouping: false, maximumFractionDigits }).format(number) : '0'
}

function Logo() { return <div className="brand-mark"><Sparkles size={17} strokeWidth={1.6} /><span>Casting</span></div> }

function StatCard({ label, value, unit, icon: Icon, accent = '' }) {
  return <article className="stat-card"><div className={`stat-icon ${accent}`}><Icon size={17} strokeWidth={1.65} /></div><div className="stat-copy"><span>{label}</span><strong>{value}<small>{unit}</small></strong></div></article>
}

function StatusBadge({ status }) { return <span className={`status-badge ${status.toLowerCase()}`}><span />{status}</span> }

function StoneDetails({ stones, fallbackCount }) {
  const total = stones?.length ? stones.reduce((sum, stone) => sum + Number(stone.quantity ?? 1), 0) : Number(fallbackCount) || 0
  if (!stones?.length) return <span>{total} stones</span>
  return <details className="stone-details-dropdown"><summary><span className="stone-detail-summary-count">{total} stones</span><span className="stone-detail-summary-label">View breakdown</span></summary><div className="stone-detail-popover"><div className="stone-detail-title"><Gem size={14} /><strong>Stone requirements</strong></div><div className="stone-detail-table"><div className="stone-detail-heading"><span>STONE TYPE</span><span>COUNT</span></div>{stones.map((stone, index) => <div className="stone-detail-row" key={stone.id ?? index}><span>{stone.type}</span><strong>{stone.quantity ?? 1} <small>pcs</small></strong></div>)}</div><div className="stone-detail-total"><span>Total stones</span><strong>{total}</strong></div></div></details>
}

function EmptyState({ title, text, icon: Icon = Package }) {
  return <div className="empty-state"><div><Icon size={22} strokeWidth={1.5} /></div><strong>{title}</strong><span>{text}</span></div>
}

function CastingModal({ onClose, onSaved, casting = null, inline = false, stoneTypes = [] }) {
  const [form, setForm] = useState(() => casting ? { serial: casting.serial, design: casting.design, gross_weight: formatDecimal(casting.gross_weight) } : { design: '', gross_weight: '' })
  const [stones, setStones] = useState(() => (casting?.stones || []).map((stone) => ({
    type: stone.type === 'Other' ? 'Other' : stone.type,
    customType: stone.type === 'Other' ? stone.type : '',
    quantity: String(stone.quantity ?? 1),
    weight: String(stone.weight ?? '0.000'),
  })))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })
  function addStone() {
    setStones((current) => current.length < 100 ? [...current, { type: '', customType: '', quantity: '1', weight: '0.000' }] : current)
  }
  function stoneName(stone) {
    return stone.type === 'Other' ? stone.customType.trim() : stone.type
  }
  function removeStone(index) {
    setStones((current) => current.filter((_, stoneIndex) => stoneIndex !== index))
  }
  function changeStone(index, key, value) {
    setStones((current) => current.map((stone, stoneIndex) => stoneIndex === index ? { ...stone, [key]: value } : stone))
  }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError('')
    if (stones.length > 100) { setError('You can add up to 100 stone types.'); setSaving(false); return }
    if (stones.some((stone) => !stoneName(stone) || !stone.quantity || !Number.isInteger(Number(stone.quantity)) || Number(stone.quantity) < 1 || stone.weight === '' || !Number.isFinite(Number(stone.weight)) || Number(stone.weight) < 0)) { setError('Enter a stone name, positive piece count and non-negative stone weight for every row.'); setSaving(false); return }
    const stoneQuantity = stones.reduce((total, stone) => total + Number(stone.quantity), 0)
    const stoneWeight = stones.reduce((total, stone) => total + (Number(stone.weight) || 0), 0)
    const payload = { ...form, stone_count: stoneQuantity, stone_weight: stoneWeight.toFixed(3), stones: stones.map((stone) => ({ type: stoneName(stone), quantity: stone.quantity, weight: stone.weight || '0.000' })) }
    try { const data = await api(casting ? `/castings/${casting.id}/` : '/castings/', { method: casting ? 'PATCH' : 'POST', body: JSON.stringify(payload) }); onSaved(data.casting); onClose() }
    catch (err) { setError(err.message.includes('fetch') ? 'Django API unavailable. Start the backend to save this casting.' : err.message) }
    finally { setSaving(false) }
  }
  return <div className={`modal-backdrop ${inline ? 'modal-inline' : ''}`} onMouseDown={(event) => !inline && event.target === event.currentTarget && onClose()}><section className={`modal-card ${inline ? 'casting-inline-card' : ''}`} role={inline ? 'region' : 'dialog'} aria-modal={inline ? undefined : true} aria-labelledby="modal-title"><div className="modal-top"><div><span className="eyebrow">CASTING REGISTER</span><h2 id="modal-title">{casting ? 'Edit casting' : 'Start a new piece'}</h2><p>{casting ? 'Update the casting details.' : 'Record the design and stone details.'}</p></div><button className="icon-button" onClick={onClose} aria-label={inline ? 'Back to dashboard' : 'Close'}><X size={18} /></button></div><form onSubmit={submit} className="casting-form"><label className="full-field">Serial number<input name="serial" placeholder="Auto-generated if blank" value={form.serial || ''} onChange={change} /></label><label className="full-field">Design name<input autoFocus name="design" placeholder="e.g. Antique lotus pendant" value={form.design} onChange={change} required /></label><label>Weight (g)<input name="gross_weight" type="number" min="0.001" step="0.001" placeholder="0.000" value={form.gross_weight} onChange={change} required /></label><div className="full-field stone-controls"><strong>Stones</strong><button className="gold-button add-stones-button" type="button" onClick={addStone} disabled={stones.length >= 100}><Plus size={14} /> Add Stones</button></div>{stones.length > 0 && <div className="full-field stone-entry-list"><div className="stone-entry-heading"><span /><span>NAME</span><span>PIECES</span><span /> </div>{stones.map((stone, index) => <div className="stone-entry-row" key={index}><span className="stone-row-number">{String(index + 1).padStart(2, '0')}</span><div className="stone-name-field"><select aria-label={`Stone ${index + 1} name`} value={stone.type} onChange={(event) => changeStone(index, 'type', event.target.value)} required><option value="">Choose a stone</option>{stone.type && !stoneTypes.includes(stone.type) && stone.type !== 'Other' && <option value={stone.type}>{stone.type}</option>}{stoneTypes.map((type) => <option key={type}>{type}</option>)}<option>Other</option></select>{stone.type === 'Other' && <input aria-label={`Stone ${index + 1} custom name`} placeholder="Enter stone name" value={stone.customType} onChange={(event) => changeStone(index, 'customType', event.target.value)} required />}</div><input aria-label={`Stone ${index + 1} pieces`} type="number" min="1" step="1" value={stone.quantity} onChange={(event) => changeStone(index, 'quantity', event.target.value)} required /><button className="stone-remove-button" type="button" onClick={() => removeStone(index)} aria-label={`Delete stone ${index + 1}`} title="Delete stone"><X size={14} /></button></div>)}<div className="stone-total"><span>Total pieces: <strong>{stones.reduce((total, stone) => total + (Number(stone.quantity) || 0), 0)}</strong></span></div></div>}{error && <p className="form-error full-field">{error}</p>}<div className="form-footer full-field"><span><CircleDot size={13} /> Serial assigned automatically when blank</span><button className="gold-button" disabled={saving}>{saving ? 'Saving…' : casting ? 'Save changes' : 'Create casting'}<ArrowUpRight size={15} /></button></div></form></section></div>
}

function InventoryModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', category: 'Metal', quantity: '', unit: 'g', reorder_level: '0' })
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false)
  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }) }
  async function submit(event) { event.preventDefault(); setSaving(true); setError(''); try { onSaved(await api('/inventory/', { method: 'POST', body: JSON.stringify(form) })); onClose() } catch (err) { setError(err.message.includes('fetch') ? 'Start the Django API to save inventory.' : err.message) } finally { setSaving(false) } }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal-card" role="dialog" aria-modal="true"><div className="modal-top"><div><span className="eyebrow">STOCK REGISTER</span><h2>Add inventory</h2><p>Keep your materials and reorder points in view.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div><form onSubmit={submit} className="casting-form"><label className="full-field">Item name<input autoFocus name="name" placeholder="e.g. 22K casting gold" value={form.name} onChange={change} required /></label><label>Category<select name="category" value={form.category} onChange={change}><option>Metal</option><option>Stone</option><option>Consumable</option><option>Other</option></select></label><label>Quantity<input name="quantity" type="number" min="0" step="0.001" value={form.quantity} onChange={change} required /></label><label>Unit<input name="unit" value={form.unit} onChange={change} required /></label><label>Reorder level<input name="reorder_level" type="number" min="0" step="0.001" value={form.reorder_level} onChange={change} /></label>{error && <p className="form-error full-field">{error}</p>}<div className="form-footer full-field"><span>Stock level is tracked by category</span><button className="gold-button" disabled={saving}>{saving ? 'Saving…' : 'Add to inventory'}<ArrowUpRight size={15} /></button></div></form></section></div>
}

function StoneManager({ stones, onAdded, onDeleted }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError('')
    try { const result = await api('/stones/', { method: 'POST', body: JSON.stringify({ name }) }); setName(''); await onAdded(result.stone_type) }
    catch (err) { setError(err.message.includes('fetch') ? 'Django API unavailable. Start the backend to save stone types.' : err.message) }
    finally { setSaving(false) }
  }
  async function removeStone(stone) {
    setDeletingId(stone.id); setError('')
    try { await api(`/stones/${stone.id}/`, { method: 'DELETE' }); await onDeleted(stone) }
    catch (err) { setError(err.message || 'Could not delete this stone type.') }
    finally { setDeletingId(null) }
  }
  return <div className="stone-manager">
    <form className="stone-manager-form" onSubmit={submit}><label htmlFor="stone-type-name">Stone name</label><div><input id="stone-type-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Diamond, Ruby or Pearl" maxLength={80} required /><button className="gold-button" disabled={saving}>{saving ? 'Saving…' : 'Add stone'}<Plus size={15} /></button></div>{error && <p className="form-error">{error}</p>}</form>
    <div className="stone-manager-list-heading"><div><h3>Available stone types</h3><p>These options appear when you add stones to a casting.</p></div><span>{stones.length} type{stones.length === 1 ? '' : 's'}</span></div>
    {stones.length ? <div className="stone-type-grid">{stones.map((stone) => <article className="stone-type-card" key={stone.id}><span><Gem size={16} /></span><strong>{stone.name}</strong><button className="stone-type-delete" type="button" onClick={() => removeStone(stone)} disabled={deletingId === stone.id} aria-label={`Delete ${stone.name}`} title="Delete stone type"><Trash2 size={14} /></button></article>)}</div> : <EmptyState title="No stone types yet" text="Add your first stone type above. It will be available in the New casting form." icon={Gem} />}
  </div>
}

function NewOrderForm({ castings, onSaved }) {
  const [customerName, setCustomerName] = useState('')
  const [lines, setLines] = useState([{ casting_id: '', weight_per_piece: '' }])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  function updateLine(index, key, value) { setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, [key]: value } : line)) }
  function selectCasting(index, castingId) { const casting = castings.find((item) => String(item.id) === castingId); setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, casting_id: castingId, weight_per_piece: casting ? formatDecimal(casting.gross_weight) : '' } : line)) }
  function addLine() { setLines((current) => [...current, { casting_id: '', weight_per_piece: '' }]) }
  function removeLine(index) { setLines((current) => current.length === 1 ? [{ casting_id: '', weight_per_piece: '' }] : current.filter((_, lineIndex) => lineIndex !== index)) }
  const selectedCastings = lines.map((line) => ({ line, casting: castings.find((item) => String(item.id) === line.casting_id) })).filter((entry) => entry.casting)
  function requiredStones(casting, weight) {
    const baseWeight = Number(casting.gross_weight)
    const requestedWeight = Number(weight || casting.gross_weight)
    return (casting.stones || []).map((stone) => ({ type: stone.type, quantity: baseWeight > 0 ? Math.round(Number(stone.quantity) * requestedWeight / baseWeight) : 0 })).filter((stone) => stone.quantity > 0)
  }
  const stoneRequirements = Array.from(new Set(selectedCastings.flatMap(({ line, casting }) => requiredStones(casting, line.weight_per_piece).map((stone) => stone.type)))).map((type) => {
    const castingsUsingStone = selectedCastings.map(({ line, casting }) => ({ casting, quantity: requiredStones(casting, line.weight_per_piece).find((stone) => stone.type === type)?.quantity || 0 })).filter((entry) => entry.quantity > 0)
    return { type, castings: castingsUsingStone, quantity: castingsUsingStone.reduce((sum, entry) => sum + entry.quantity, 0) }
  })
  const totalRequiredStones = stoneRequirements.reduce((sum, stone) => sum + stone.quantity, 0)
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError('')
    const items = lines.map((line) => ({ casting_id: line.casting_id, quantity: 1, weight_per_piece: line.weight_per_piece }))
    if (items.some((item) => !item.casting_id)) { setError('Select a casting for every order row.'); setSaving(false); return }
    if (new Set(items.map((item) => item.casting_id)).size !== items.length) { setError('Choose each casting once.'); setSaving(false); return }
    if (items.some((item) => !Number.isFinite(Number(item.weight_per_piece)) || Number(item.weight_per_piece) <= 0)) { setError('Enter a weight greater than zero for every casting.'); setSaving(false); return }
    try { const result = await api('/orders/', { method: 'POST', body: JSON.stringify({ customer_name: customerName, items }) }); setCustomerName(''); setLines([{ casting_id: '', weight_per_piece: '' }]); onSaved(result.order) }
    catch (err) { setError(err.message.includes('fetch') ? 'Django API unavailable. Start the backend to save this order.' : err.message) }
    finally { setSaving(false) }
  }
  return <form className="new-order-form" onSubmit={submit}>
    <div className="order-form-intro"><div><strong>New order</strong><span>Select a casting and enter its weight. Stone requirements update automatically.</span></div><label>Customer name<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Customer name" required maxLength={120} /></label></div>
    <div className="order-lines-heading"><span>Casting</span><span>Weight (g)</span><span /></div>
    <div className="order-casting-list">{castings.length ? lines.map((line, index) => <div className="order-line" key={index}><select aria-label={`Casting ${index + 1}`} value={line.casting_id} onChange={(event) => selectCasting(index, event.target.value)} required><option value="">Select casting</option>{castings.map((option) => <option key={option.id} value={option.id} disabled={lines.some((other, otherIndex) => otherIndex !== index && other.casting_id === String(option.id))}>{option.serial} · {option.design} · base {formatDecimal(option.gross_weight)} g</option>)}</select><input aria-label="Weight in grams" type="number" min="0.001" step="0.001" value={line.weight_per_piece} onChange={(event) => updateLine(index, 'weight_per_piece', event.target.value)} required /><button className="stone-remove-button" type="button" aria-label="Remove casting" onClick={() => removeLine(index)}><X size={14} /></button></div>) : <EmptyState title="No castings available" text="Create a casting design before creating an order." icon={Package} />}</div>
    {castings.length > 0 && <button className="filter-button add-order-line" type="button" onClick={addLine}><Plus size={14} /> Add casting</button>}
    {selectedCastings.length > 0 && <div className="order-stone-preview-list"><section className="order-stone-preview"><div className="saved-stone-title"><Gem size={14} /><strong>Stone requirements</strong></div>{stoneRequirements.length ? <div className="saved-stone-table order-preview-table"><div className="saved-stone-table-head"><span>STONE TYPE</span><span>NUMBER OF STONES</span><span>CASTING / QTY</span></div>{stoneRequirements.map((stone) => <div className="saved-stone-table-row" key={stone.type}><span className="saved-stone-name">{stone.type}</span><strong>{stone.quantity} <small>pcs</small></strong><div className="saved-stone-by-casting">{stone.castings.map(({ casting, quantity }) => <span key={casting.id}><b>{casting.design}</b><small>{quantity} pcs</small></span>)}</div></div>)}</div> : <p className="no-order-stones">No stones required at the selected weights.</p>}<div className="saved-stone-total"><span>{stoneRequirements.length} stone type{stoneRequirements.length === 1 ? '' : 's'}</span><strong>Total stones <b>{totalRequiredStones}</b></strong></div></section></div>}
    {error && <p className="form-error">{error}</p>}<div className="order-form-footer"><button type="button" className="filter-button" onClick={() => { setCustomerName(''); setLines([{ casting_id: '', weight_per_piece: '' }]); setError('') }}>Clear form</button><button type="submit" className="gold-button" disabled={saving || !castings.length}>{saving ? 'Saving order…' : 'Save order'}<ArrowUpRight size={15} /></button></div>
  </form>
}

function OrderList({ orders, onDelete }) {
  if (!orders.length) return <EmptyState title="No new orders yet" text="Create an order and record the stone requirements for every serial." icon={ClipboardList} />
  return <div className="saved-order-list">{orders.map((order) => {
    const totalStones = order.stone_totals.reduce((sum, stone) => sum + stone.quantity, 0)
    return <article className="saved-order" key={order.id}>
      <button className="order-delete-button" type="button" onClick={() => onDelete(order)} aria-label={`Delete order ${order.order_number}`} title="Delete order"><Trash2 size={15} /></button>
      <div className="saved-order-heading"><div><strong>{order.order_number}</strong><span>{order.customer_name || 'Customer not specified'}</span></div><time>{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.created_at))}</time></div>
      <section className="saved-stone-requirements">
        <div className="saved-stone-title"><Gem size={14} /><strong>Stone requirements</strong></div>
        {order.stone_totals.length ? <div className="saved-stone-table"><div className="saved-stone-table-head"><span>STONE TYPE</span><span>NUMBER OF STONES</span><span>CASTING / QTY</span></div>{order.stone_totals.map((stone) => <div className="saved-stone-table-row" key={stone.type}><span className="saved-stone-name">{stone.type}</span><strong>{stone.quantity} <small>pcs</small></strong><div className="saved-stone-by-casting">{order.items.map((item) => { const used = item.stones?.find((entry) => entry.type === stone.type)?.quantity || 0; return used > 0 && <span key={item.casting_id}><b>{item.design}</b><small>{used} pcs</small></span> })}</div></div>)}</div> : <p className="no-order-stones">No casting stone details are available for this order.</p>}
        <div className="saved-stone-total"><span>{order.stone_totals.length} stone type{order.stone_totals.length === 1 ? '' : 's'}</span><strong>Total stones <b>{totalStones}</b></strong></div>
      </section>
    </article>
  })}</div>
}

function OrderRegister({ orders, onDelete, query, dateFrom, dateTo }) {
  const filteredOrders = orders.filter((order) => {
    const customerMatches = (order.customer_name || '').toLowerCase().includes(query.trim().toLowerCase())
    const created = new Date(order.created_at)
    const orderDate = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`
    return customerMatches && (!dateFrom || orderDate >= dateFrom) && (!dateTo || orderDate <= dateTo)
  })
  if (orders.length && !filteredOrders.length) return <EmptyState title="No matching orders" text="No saved orders match this customer and date. Try changing the filters." icon={Search} />
  return <OrderList orders={filteredOrders} onDelete={onDelete} />
}

function DataTable({ rows, onStatus, onEdit, onDelete, showStatus = true, showEdit = false, showDelete = false }) {
  return <div className="table-wrap"><table><thead><tr><th>Serial</th><th>Design</th><th>Weight (g)</th><th>Stones</th>{showStatus && <th>Status</th>}{(showEdit || showDelete) && <th aria-label="Actions" />}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td className="serial-cell">{row.serial}</td><td className="design-cell">{row.design}</td><td>{formatDecimal(row.gross_weight)}</td><td>{Number(row.stone_count) ? <StoneDetails stones={row.stones} fallbackCount={row.stone_count} /> : <span className="muted">—</span>}</td>{showStatus && <td>{onStatus ? <select className="status-select" aria-label={`Update ${row.serial} status`} value={row.status} onChange={(event) => onStatus(row, event.target.value)}><option>Casting</option><option>Completed</option></select> : <StatusBadge status={row.status} />}</td>}{(showEdit || showDelete) && <td className="row-actions-cell">{showEdit && <button className="edit-row-button" type="button" onClick={() => onEdit(row)} aria-label={`Edit ${row.serial}`} title="Edit casting"><Pencil size={14} /></button>}{showDelete && <button className="delete-row-button" type="button" onClick={() => onDelete(row)} aria-label={`Delete ${row.serial}`} title="Delete casting"><Trash2 size={14} /></button>}</td>}</tr>)}</tbody></table></div>
}

function App() {
  const [active, setActive] = useState('dashboard')
  const [data, setData] = useState({ metrics: {}, recent_castings: [], inventory: [], recent_audit: [] })
  const [orders, setOrders] = useState([])
  const [orderQuery, setOrderQuery] = useState('')
  const [orderDateFrom, setOrderDateFrom] = useState('')
  const [orderDateTo, setOrderDateTo] = useState('')
  const orderDateFromRef = useRef(null)
  const orderDateToRef = useRef(null)
  const [stones, setStones] = useState([])
  const [loading, setLoading] = useState(true); const [apiError, setApiError] = useState(false)
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState(''); const [editingCasting, setEditingCasting] = useState(null); const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toast, setToast] = useState(''); const [mobileSearch, setMobileSearch] = useState(false)
  const refresh = useCallback(async () => { try { const result = await api('/summary/'); setData(result); setApiError(false) } catch { setData({ metrics: { total_castings: fallbackRows.length, total_orders: 0, completed_castings: fallbackRows.filter((row) => row.status === 'Completed').length, pieces_today: 4, metal_cast_today: '64.63', stone_weight_today: '1.93', in_casting: 1 }, recent_castings: fallbackRows, inventory: [{ id: 'sample-1', name: '22K casting gold', category: 'Metal', quantity: '186.500', unit: 'g', reorder_level: '40.000' }, { id: 'sample-2', name: 'Polishing compound', category: 'Consumable', quantity: '12.000', unit: 'pcs', reorder_level: '5.000' }], recent_audit: [] }); setApiError(true) } finally { setLoading(false) } }, [])
  useEffect(() => { refresh() }, [refresh])
  const refreshOrders = useCallback(async () => { try { const result = await api('/orders/'); setOrders(result.orders || []) } catch { setOrders([]) } }, [])
  useEffect(() => { refreshOrders() }, [refreshOrders])
  const refreshStones = useCallback(async () => { try { const result = await api('/stones/'); setStones(result.stone_types || []) } catch { setStones([]) } }, [])
  useEffect(() => { refreshStones() }, [refreshStones])
  useEffect(() => { if (!toast) return; const timeout = setTimeout(() => setToast(''), 2800); return () => clearTimeout(timeout) }, [toast])
  const rows = useMemo(() => { let result = data.recent_castings || []; const term = query.trim().toLowerCase(); if (term) result = result.filter((row) => `${row.serial} ${row.design}`.toLowerCase().includes(term)); if (filter === 'today') { const today = new Date().toDateString(); result = result.filter((row) => new Date(row.created_at).toDateString() === today) } return result }, [data.recent_castings, query, filter])
  const stoneTypes = stones.map((stone) => stone.name)
  const title = navItems.find((item) => item.id === active)?.label || (active === 'labels' ? 'Casting' : active === 'orders' ? 'New Order' : 'Dashboard')
  const pageDescription = active === 'dashboard' ? 'A clear view of every piece moving through your studio.' : active === 'new' ? 'Create a casting with its weight and stone requirements.' : active === 'orders' ? 'Choose castings and enter their requested weights.' : active === 'order' ? 'Review saved customer orders and total stone requirements.' : active === 'inventory' ? 'Materials, stones and consumables on hand.' : active === 'stones' ? 'A complete record of stones set into your pieces.' : active === 'labels' ? 'Find, print and export your casting register.' : 'A transparent trail of changes across the workshop.'
  function selectPage(id) { setActive(id); setSidebarOpen(false) }
  async function updateStatus(row, status) { try { await api(`/castings/${row.id}/`, { method: 'PATCH', body: JSON.stringify({ status }) }); await refresh(); setToast(`${row.serial} moved to ${status.toLowerCase()}`) } catch { setToast('Connect the backend to update casting status.') } }
  async function deleteCasting(row) { try { await api(`/castings/${row.id}/`, { method: 'DELETE' }); await refresh(); setToast(`${row.serial} deleted`) } catch (err) { setToast(err.message || 'Could not delete this casting.') } }
  async function deleteOrder(order) { try { await api(`/orders/${order.id}/`, { method: 'DELETE' }); await refreshOrders(); setToast(`${order.order_number} deleted`) } catch (err) { setToast(err.message || 'Could not delete this order.') } }

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}><div className="sidebar-brand"><Logo /><button className="sidebar-close icon-button" onClick={() => setSidebarOpen(false)}><X size={19} /></button></div><nav className="nav-list" aria-label="Main navigation">{navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => selectPage(id)} className={`nav-item ${active === id ? 'nav-active' : ''} ${id === 'order' ? 'nav-spaced' : ''}`}><Icon size={17} strokeWidth={1.7} /><span>{label}</span>{id === 'inventory' && data.inventory?.length > 0 && <em>{data.inventory.length}</em>}</button>)}</nav><div className="sidebar-bottom"><div className="sidebar-rule" /><div className="studio-avatar">AC</div><div className="studio-info"><strong>Aurum Workshop</strong><span>Workshop manager</span></div><button className="more-button" aria-label="Workspace options"><span>···</span></button><div className="sidebar-footnote"><CircleDot size={12} /> All pieces accounted for</div></div></aside>
    {sidebarOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <main className="main-area"><header className="topbar"><div className="topbar-title"><button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button><div className="topbar-page-copy"><span className="crumb-current">{title}</span><small>{pageDescription}</small></div></div><div className="topbar-actions">{active === 'inventory' ? <button className="gold-button topbar-cta" onClick={() => setModal('inventory')}><Plus size={15} /> Add stock</button> : active === 'order' ? <button className="gold-button topbar-cta" onClick={() => selectPage('orders')}><Plus size={15} /> New Order</button> : !['orders', 'new'].includes(active) && <button className="gold-button topbar-cta" onClick={() => setModal('casting')}><Plus size={15} /> New casting</button>}<span className="date-pill"><CalendarDays size={15} />{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())}</span><span className="top-divider" /><button className="icon-button top-action" aria-label="Activity" onClick={() => setActive('audit')}><Activity size={17} /></button><button className="profile-button" aria-label="Profile">A</button></div></header>
      <div className="page-content">
      {apiError && <div className="api-notice"><span className="notice-dot" /><span><strong>Showing a sample preview.</strong> Start Django to load live workshop data.</span><code>localhost:3001</code></div>}

      {active === 'dashboard' && <><section className="stats-grid"><StatCard label="Casting" value={data.metrics?.total_castings ?? 0} icon={Package} accent="amber" /><StatCard label="Order" value={data.metrics?.total_orders ?? 0} icon={ClipboardList} accent="slate" /><StatCard label="Stone" value={stones.length} icon={Gem} accent="rose" /><StatCard label="Completed" value={data.metrics?.completed_castings ?? 0} icon={Check} accent="olive" /></section>
        <section className="panel recent-panel"><div className="panel-heading"><div className="section-title-wrap"><div className="section-icon"><Clock3 size={16} /></div><div><h2>Recent castings</h2><p className="panel-caption">A little progress, one piece at a time.</p></div></div><div className="table-controls"><label className="search-field"><Search size={15} /><input placeholder="Search serial or design…" value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>⌘ K</kbd></label><button className={`filter-button ${filter === 'today' ? 'filter-active' : ''}`} onClick={() => setFilter(filter === 'today' ? 'all' : 'today')}><CalendarDays size={14} /> Today</button></div></div>{loading ? <div className="table-loading"><span className="loading-spinner" />Loading the workshop…</div> : rows.length ? <DataTable rows={rows} onStatus={updateStatus} showStatus={false} showEdit onEdit={(row) => { setEditingCasting(row); setModal('edit-casting') }} showDelete onDelete={deleteCasting} /> : <EmptyState title={apiError ? 'Your workshop is ready' : 'Nothing here just yet'} text={apiError ? 'Connect to the Django API, or create your first casting.' : query ? 'Try another design or serial number.' : 'Create a casting and your latest work will appear here.'} icon={apiError ? Sparkles : Search} />}<div className="panel-footer"><span>Showing <strong>{rows.length}</strong> of <strong>{data.recent_castings?.length || 0}</strong> pieces</span></div></section>
        </>}

      {active === 'new' && <div className="new-casting-page"><CastingModal inline stoneTypes={stoneTypes} onClose={() => setActive('dashboard')} onSaved={async (casting) => { await refresh(); setActive('dashboard'); setToast(`${casting.serial} added to your casting register`) }} /></div>}

      {active === 'orders' && <section className="panel page-panel"><div className="panel-heading"><div className="section-title-wrap"><div className="section-icon"><ClipboardList size={17} /></div><div><h2>Customer order</h2><p className="panel-caption">Select a casting and adjust its weight to see stone requirements.</p></div></div></div><NewOrderForm castings={data.recent_castings || []} onSaved={async (order) => { await refreshOrders(); setToast(`${order.order_number} saved`) }} /><div className="panel-footer"><span>Stone requirements are scaled from each casting’s base weight.</span><span className="footer-status"><ClipboardList size={12} /> Save to database</span></div></section>}

      {active === 'order' && <section className="panel page-panel"><div className="panel-heading"><div className="section-title-wrap"><div className="section-icon"><ClipboardList size={17} /></div><div><h2>Saved orders</h2><p className="panel-caption">Stone requirements scale with the entered weight and casting quantity.</p></div></div><div className="table-controls"><label className="search-field order-search-field"><Search size={15} /><input aria-label="Search orders by customer name" placeholder="Search customer" value={orderQuery} onChange={(event) => setOrderQuery(event.target.value)} /></label><div className="order-date-range"><label><span>From</span><input ref={orderDateFromRef} aria-label="Filter orders from date" type="date" value={orderDateFrom} onChange={(event) => setOrderDateFrom(event.target.value)} /><button className="order-calendar-button" type="button" aria-label="Open start date calendar" title="Select start date" onClick={() => { const input = orderDateFromRef.current; if (input?.showPicker) input.showPicker(); else input?.focus() }}><CalendarDays size={14} /></button></label><span className="order-date-separator">–</span><label><span>To</span><input ref={orderDateToRef} aria-label="Filter orders to date" type="date" value={orderDateTo} min={orderDateFrom || undefined} onChange={(event) => setOrderDateTo(event.target.value)} /><button className="order-calendar-button" type="button" aria-label="Open end date calendar" title="Select end date" onClick={() => { const input = orderDateToRef.current; if (input?.showPicker) input.showPicker(); else input?.focus() }}><CalendarDays size={14} /></button></label></div><button className="gold-button" onClick={() => selectPage('orders')}><Plus size={14} /> New Order</button></div></div><OrderRegister orders={orders} onDelete={deleteOrder} query={orderQuery} dateFrom={orderDateFrom} dateTo={orderDateTo} /><div className="panel-footer"><span>Each order shows its own stone breakdown and total.</span><span className="footer-status"><ClipboardList size={12} /> Order register</span></div></section>}

      {active === 'inventory' && <section className="panel page-panel"><div className="panel-heading"><div className="section-title-wrap"><div className="section-icon"><Boxes size={17} /></div><div><h2>Workshop inventory</h2><p className="panel-caption">{data.inventory?.length || 0} material{data.inventory?.length === 1 ? '' : 's'} on record</p></div></div><button className="filter-button" onClick={() => setModal('inventory')}><Plus size={14} /> Add stock</button></div>{data.inventory?.length ? <div className="table-wrap"><table><thead><tr><th>Item</th><th>Category</th><th>Quantity</th><th>Reorder point</th><th>Stock status</th></tr></thead><tbody>{data.inventory.map((item) => { const low = Number(item.quantity) <= Number(item.reorder_level); return <tr key={item.id}><td className="design-cell">{item.name}</td><td>{item.category}</td><td>{formatDecimal(item.quantity)} {item.unit}</td><td>{formatDecimal(item.reorder_level)} {item.unit}</td><td><span className={`stock-status ${low ? 'stock-low' : 'stock-ok'}`}><span />{low ? 'Reorder soon' : 'In stock'}</span></td></tr> })}</tbody></table></div> : <EmptyState title="Your stock ledger starts here" text="Add your metals, stones and consumables to keep an eye on supplies." icon={Boxes} />}<div className="panel-footer"><span>Stock is measured in the unit selected when an item is added.</span><span className="footer-status"><span /> {apiError ? 'Preview data' : 'Up to date'}</span></div></section>}

      {active === 'stones' && <section className="panel page-panel"><div className="panel-heading"><div className="section-title-wrap"><div className="section-icon rose-icon"><Gem size={17} /></div><div><h2>Stone types</h2><p className="panel-caption">Manage the stone options used in your casting records.</p></div></div></div><StoneManager stones={stones} onAdded={async (stone) => { await refreshStones(); setToast(`${stone.name} added to stone types`) }} onDeleted={async (stone) => { await refreshStones(); setToast(`${stone.name} removed from stone types`) }} /><div className="panel-footer"><span>Saved stone types are available when adding stones to a casting.</span><span className="footer-status"><Gem size={12} /> {stones.length} available</span></div></section>}

      {active === 'labels' && <section className="panel page-panel"><div className="panel-heading"><div className="section-title-wrap"><div className="section-icon"><Tag size={17} /></div><div><h2>Casting register</h2><p className="panel-caption">Print a piece label from your casting register.</p></div></div><div className="table-controls"><label className="search-field"><Search size={15} /><input placeholder="Search serial or design…" value={query} onChange={(event) => setQuery(event.target.value)} /></label></div></div>{rows.length ? <DataTable rows={rows} onStatus={updateStatus} showDelete onDelete={deleteCasting} /> : <EmptyState title="No casting labels yet" text="Create your first casting to start the register." icon={Tag} />}<div className="panel-footer"><span>{rows.length} piece{rows.length === 1 ? '' : 's'} in the casting register</span></div></section>}

      {active === 'audit' && <section className="panel page-panel"><div className="panel-heading"><div className="section-title-wrap"><div className="section-icon"><Activity size={17} /></div><div><h2>Workshop activity</h2><p className="panel-caption">A running record of updates made in the studio.</p></div></div><span className="live-pill"><span /> Live log</span></div>{data.recent_audit?.length ? <div className="audit-list">{data.recent_audit.map((entry) => <div className="audit-entry" key={entry.id}><div className="audit-icon"><Check size={15} /></div><div className="audit-text"><strong>{entry.action}</strong><span>{entry.detail || 'Workshop record updated'}</span></div><time>{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(entry.created_at))}</time></div>)}</div> : <EmptyState title="The workshop is quiet" text="New castings and stock updates will leave a trail here." icon={Activity} />}<div className="panel-footer"><span>Updates are recorded automatically.</span><span className="footer-status"><span /> {data.recent_audit?.length || 0} recent updates</span></div></section>}
      <footer className="page-footer"><span>Casting <span>·</span> Made for the work of your hands.</span><span>Every detail, accounted for.</span></footer></div></main>
    {(modal === 'casting' || modal === 'edit-casting') && <CastingModal key={modal === 'edit-casting' ? editingCasting?.id : 'new'} casting={modal === 'edit-casting' ? editingCasting : null} stoneTypes={stoneTypes} onClose={() => { setModal(''); setEditingCasting(null) }} onSaved={async (casting) => { await refresh(); setActive('dashboard'); setToast(modal === 'edit-casting' ? `${casting.serial} updated` : `${casting.serial} added to your casting register`) }} />}
    {modal === 'inventory' && <InventoryModal onClose={() => setModal('')} onSaved={async (item) => { await refresh(); setToast(`${item.name} added to inventory`) }} />}
    {toast && <div className="toast"><span><Check size={14} /></span>{toast}<button onClick={() => setToast('')} aria-label="Dismiss notification"><X size={14} /></button></div>}
    <button className="mobile-search-toggle" aria-label={mobileSearch ? 'Close search' : 'Search castings'} onClick={() => setMobileSearch(!mobileSearch)}>{mobileSearch ? <X size={19} /> : <Search size={19} />}</button>{mobileSearch && <div className="mobile-search-pop"><Search size={15} /><input autoFocus placeholder="Search serial or design…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>}
  </div>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)
