import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Chart from 'chart.js/auto'
import Viewer from './Viewer'
import AlgorithmGuide from './AlgorithmGuide'
import './styles.css'

const routes = ['Dashboard', 'Trucks', 'Cargo', 'Optimization Studio', 'Algorithm Guide']
const icons = ['▦', '▰', '◈', '◉', '≡']
const dimensions = [['length_m', 'Length (m)'], ['width_m', 'Width (m)'], ['height_m', 'Height (m)']]
const number = n => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 3 })
const money = n => '₹' + number(n)
const volume = item => Number(item.length_m) * item.width_m * item.height_m
const sum = (items, field) => items.reduce((total, item) => total + Number(item[field]), 0)
const descriptions = {
  Dashboard: 'Track inventory, available capacity and your latest load plan.',
  Trucks: 'Set the internal dimensions and payload for each vehicle.',
  Cargo: 'Manage the package inventory or import a CSV manifest.',
  'Optimization Studio': 'Compare three loading strategies on the same truck and manifest.',
  'Algorithm Guide': 'Review the logic, complexity and limitations behind each method.',
}

async function api(path, method = 'GET', data) {
  const response = await fetch('/api' + path, {
    method,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  })
  if (response.status === 204) return
  const payload = await response.json()
  if (!response.ok) {
    const message = Array.isArray(payload.detail)
      ? payload.detail.map(e => e.loc.slice(1).join('.') + ' ' + e.msg).join(' · ')
      : payload.detail
    throw new Error(message || 'The server could not complete the request.')
  }
  return payload
}

function Metric({ label, value, caption }) {
  return <div className="paper metric"><span>{label}</span><strong>{value}</strong>{caption && <small>{caption}</small>}</div>
}

function Table({ headers, rows }) {
  return <div className="table-scroll"><table><thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(({ key, cells }) => <tr key={key}>{cells.map((value, i) => <td key={i}>{value}</td>)}</tr>)}</tbody>
  </table>{!rows.length && <p className="empty-note">No entries to show.</p>}</div>
}

function Inventory({ trucks, items, fleet = [], reload }) {
  const table = trucks ? 'trucks' : 'cargo'
  const singular = trucks ? 'truck' : 'package'
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sort, setSort] = useState('')
  const [sortTruck, setSortTruck] = useState(fleet[0]?.id || '')
  const [ranking, setRanking] = useState(null)
  useEffect(() => {
    setRanking(null)
    if (!sort || (sort === 'efficiency' && !sortTruck)) return
    let current = true
    const query = new URLSearchParams({ by: sort, truck_id: sortTruck })
    api('/cargo/ranked?' + query).then(rows => {
      if (current) setRanking(rows)
    }).catch(e => {
      if (current) setError(e.message)
    })
    return () => { current = false }
  }, [sort, sortTruck, items])
  const file = useRef(null)
  const fields = [['id', trucks ? 'Truck ID' : 'Package ID'], ['name', 'Name'], ...dimensions,
    ...(trucks ? [['payload_kg', 'Max payload (kg)']] : [['weight_kg', 'Weight (kg)'], ['profit_inr', 'Delivery profit (₹)']])]
  const edit = item => {
    setEditing(!!item)
    setForm(item || { rotation: true, stackable: true })
    setNotice('')
    setError('')
  }
  const run = async (action, message) => {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await action()
      await reload()
      setNotice(message)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  const submit = e => {
    e.preventDefault()
    run(async () => {
      await api('/' + table + (editing ? '/' + encodeURIComponent(form.id) : ''), editing ? 'PUT' : 'POST', form)
      setForm(null)
    }, 'Changes saved.')
  }
  return <div className="stack">
    <section className="paper">
      <div className="section-head"><div><h2>{trucks ? 'Fleet inventory' : 'Cargo manifest'}</h2><p>{items.length} available</p></div>
        <div className="actions">
          {!trucks && <><input ref={file} type="file" className="hidden" accept=".csv,text/csv" onChange={e => {
            const input = e.currentTarget
            const csv = input.files[0]
            input.value = ''
            if (csv) run(async () => api('/import', 'POST', { csv_text: await csv.text() }), 'CSV manifest imported.')
          }} /><button disabled={busy} onClick={() => file.current.click()}>Import CSV</button></>}
          <button className="primary" disabled={busy} onClick={() => edit()}>Add {singular}</button>
        </div>
      </div>
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {form && <form className="entry-form" onSubmit={submit}>
        <h3>{editing ? 'Edit' : 'Add'} {singular}</h3>
        <div className="form-grid">{fields.map(([key, label], index) => <label key={key}>{label}
          <input required type={index < 2 ? 'text' : 'number'} maxLength={index < 2 ? 80 : undefined}
            min={index < 2 ? undefined : key === 'profit_inr' ? '0' : '0.001'}
            max={index < 2 ? undefined : key.endsWith('_m') ? 100 : key === 'profit_inr' ? 10000000 : 1000000}
            step={index < 2 ? undefined : key === 'profit_inr' ? '0.01' : '0.001'}
            readOnly={editing && key === 'id'} value={form[key] ?? ''}
            onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}</div>
        {!trucks && <div className="actions">{[['rotation', 'Allow rotation'], ['stackable', 'Can support another package']].map(([key, name]) =>
          <label key={key}><input type="checkbox" checked={form[key]} onChange={e => setForm({ ...form, [key]: e.target.checked })} /> {name}</label>)}</div>}
        <div className="actions"><span>Volume {number(volume(form) || 0)} m³</span><button className="primary" disabled={busy}>Save {singular}</button><button type="button" onClick={() => setForm(null)}>Cancel</button></div>
      </form>}
      {!trucks && <div className="actions rank-options">
        <label>Rank by <select aria-label="Rank by" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="">Manifest order</option><option value="profit">Profit</option><option value="weight">Weight</option>
          <option value="volume">Volume</option><option value="efficiency" disabled={!fleet.length}>Efficiency</option>
        </select></label>
        {sort === 'efficiency' && <label>Efficiency truck <select aria-label="Efficiency truck" value={sortTruck} onChange={e => setSortTruck(e.target.value)}>
          {fleet.map(truck => <option key={truck.id} value={truck.id}>{truck.name}</option>)}
        </select></label>}
      </div>}
      <Table headers={['ID', 'Name', 'L × W × H (m)', 'Volume (m³)', trucks ? 'Payload (kg)' : 'Weight (kg)',
        ...(!trucks ? ['Profit', 'Rotation', 'Stackable'] : []), 'Actions']}
        rows={(ranking || items).map(item => ({ key: item.id, cells: [
          item.id, <strong>{item.name}</strong>, dimensions.map(([key]) => number(item[key])).join(' × '),
          number(volume(item)), number(trucks ? item.payload_kg : item.weight_kg),
          ...(!trucks ? [money(item.profit_inr), item.rotation ? 'Yes' : 'No', item.stackable ? 'Yes' : 'No'] : []),
          <div className="actions"><button disabled={busy} onClick={() => edit(item)}>Edit</button><button className="danger" disabled={busy}
            onClick={() => { if (window.confirm('Delete ' + item.name + '?')) run(async () => {
              await api('/' + table + '/' + encodeURIComponent(item.id), 'DELETE')
              if (form?.id === item.id) setForm(null)
            }, 'Item deleted.') }}>Delete</button></div>,
        ] }))} />
    </section>
  </div>
}

function Dashboard({ data, run, go }) {
  const best = run?.results.reduce((a, b) => a.profit >= b.profit ? a : b)
  return <div className="stack">
    <section className="hero"><div className="eyebrow">Cargo optimization workspace</div><h2>Plan a profitable load</h2>
      <p>Balance truck payload, available space and package fit before loading.</p>
      <button className="primary" onClick={go}>Open Optimization Studio</button></section>
    <div className="metrics">
      <Metric label="Available packages" value={data.cargo.length} />
      <Metric label="Available trucks" value={data.trucks.length} />
      <Metric label="Inventory weight" value={number(sum(data.cargo, 'weight_kg')) + ' kg'} />
      <Metric label="Inventory volume" value={number(data.cargo.reduce((n, p) => n + volume(p), 0)) + ' m³'} />
    </div>
    <h2>Latest load plan</h2>
    <div className="metrics"><Metric label="Best packed profit" value={best ? money(best.profit) : '—'} caption={best?.method} />
      <Metric label="Weight utilization" value={best ? number(best.weight_pct) + '%' : '—'} />
      <Metric label="Volume utilization" value={best ? number(best.volume_pct) + '%' : '—'} /></div>
    {best && <p>{run.truck.name} · {best.count} packages loaded by {best.method}</p>}
  </div>
}

function ComparisonChart({ results }) {
  const canvas = useRef(null)
  const [measure, setMeasure] = useState('profit')
  const metrics = { profit: 'Packed profit (₹)', time_ms: 'Runtime (ms)', weight_pct: 'Weight utilization (%)', volume_pct: 'Volume utilization (%)' }
  useEffect(() => {
    const chart = new Chart(canvas.current, {
      type: 'bar',
      data: { labels: results.map(r => r.method), datasets: [{
        label: metrics[measure], data: results.map(r => r[measure]),
        backgroundColor: ['#8198ba', '#2563eb', '#12a58c'], borderRadius: 5,
      }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, title: { display: true, text: metrics[measure] } }, x: { grid: { display: false } } } },
    })
    return () => chart.destroy()
  }, [results, measure])
  return <section className="paper chart">
    <div className="section-head"><h2>Performance chart</h2><select aria-label="Chart metric" value={measure} onChange={e => setMeasure(e.target.value)}>
      {Object.entries(metrics).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
    <div className="chart-canvas"><canvas ref={canvas} role="img" aria-label={metrics[measure] + ' by algorithm'} /></div>
  </section>
}

function Results({ run }) {
  const [method, setMethod] = useState(0)
  const loaded = run.results[method]
  return <>
    <div className="result-grid"><section className="paper">
      <div className="section-head"><div><h2>Algorithm comparison</h2><p>{run.truck.name} · same manifest and packing rules</p></div></div>
      <Table headers={['Metric', ...run.results.map(r => r.method)]} rows={[
        ['Packed profit', r => money(r.profit)], ['Loaded packages', r => r.count],
        ['Loaded weight (kg)', r => number(r.weight_kg)], ['Occupied volume (m³)', r => number(r.volume_m3)],
        ['Remaining payload (kg)', r => number(r.remaining_kg)], ['Remaining volume (m³)', r => number(r.remaining_m3)],
        ['Weight utilization', r => number(r.weight_pct) + '%'], ['Volume utilization', r => number(r.volume_pct) + '%'],
        ['Runtime (ms)', r => r.time_ms.toFixed(2)], ['DP modeled profit', r => r.modeled_profit === undefined ? '—' : money(r.modeled_profit)],
      ].map(([name, format]) => ({ key: name, cells: [name, ...run.results.map(format)] }))} />
    </section><ComparisonChart results={run.results} /></div>
    <section className="method-switch"><label>Load plan <select aria-label="Load plan" value={method} onChange={e => setMethod(Number(e.target.value))}>
      {run.results.map((r, i) => <option key={r.method} value={i}>{r.method}</option>)}
    </select></label>
    {loaded.modeled_ids && <p>DP modeled {loaded.modeled_ids.length} packages using {number(loaded.weight_unit_kg)} kg and {number(loaded.volume_unit_m3)} m³ steps. Packing can reject modeled packages and try alternatives.</p>}</section>
    <Viewer key={method} truck={run.truck} placed={loaded.placed} />
    <section className="paper">
      <div className="section-head"><h2>Placement manifest</h2></div>
      <Table headers={['ID', 'Package', 'X, Y, Z (m)', 'Loaded L × W × H (m)', 'Weight (kg)', 'Profit']}
        rows={loaded.placed.map(p => ({ key: p.id, cells: [p.id, p.name, p.origin.join(', '), p.size.join(' × '), number(p.weight_kg), money(p.profit_inr)] }))} />
    </section>
    <section className="paper">
      <div className="section-head"><h2>Rejected packages</h2></div>
      <Table headers={['ID', 'Package', 'Reason']} rows={loaded.rejected.map(p => ({ key: p.id, cells: [p.id, p.name, <span className="reject">{p.reason}</span>] }))} />
    </section>
  </>
}

function Studio({ data, run, onRun }) {
  const [truck, setTruck] = useState(data.trucks[0]?.id || '')
  const [dataset, setDataset] = useState('inventory')
  const [sample, setSample] = useState([])
  const [ids, setIds] = useState(() => new Set(data.cargo.slice(0, 200).map(p => p.id)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cargo = dataset === 'inventory' ? data.cargo : sample
  const chosen = cargo.filter(p => ids.has(p.id)).map(p => p.id)
  const switchDataset = async value => {
    setError('')
    setBusy(true)
    try {
      const items = value === 'inventory' ? data.cargo : await api('/samples/' + value)
      setSample(items)
      setDataset(value)
      setIds(new Set(items.slice(0, 200).map(p => p.id)))
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  const optimize = async e => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { onRun(await api('/optimize', 'POST', { truck_id: truck, cargo_ids: chosen, dataset })) }
    catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  return <div className="stack">
    <form className="paper studio" onSubmit={optimize}>
      <div className="section-head"><div><h2>Run configuration</h2><p>Choose a truck and packages to load. FCFS follows manifest order.</p></div>
        <button className="primary" disabled={busy || !truck || !chosen.length || chosen.length > 200}>{busy ? 'Working…' : 'Run comparison'}</button></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="studio-options"><label>Truck<select aria-label="Truck" value={truck} onChange={e => setTruck(e.target.value)} disabled={busy}>
        {!data.trucks.length && <option value="">Add a truck first</option>}
        {data.trucks.map(t => <option key={t.id} value={t.id}>{t.name} · {number(t.payload_kg)} kg · {number(volume(t))} m³</option>)}
      </select></label><label>Dataset<select aria-label="Dataset" value={dataset} onChange={e => switchDataset(e.target.value)} disabled={busy}>
        <option value="inventory">Current inventory</option><option value="30">30-package sample</option><option value="50">50-package benchmark</option><option value="100">100-package benchmark</option>
      </select></label></div>
      <details><summary>{chosen.length} of {cargo.length} packages selected</summary>
        <div className="actions"><button type="button" onClick={() => setIds(new Set(cargo.slice(0, 200).map(p => p.id)))}>{cargo.length > 200 ? 'Select first 200' : 'Select all'}</button>
          <button type="button" onClick={() => setIds(new Set())}>Clear</button></div>
        <div className="select-list">{cargo.map(p => <label key={p.id}>
          <input type="checkbox" checked={ids.has(p.id)} disabled={busy || (!ids.has(p.id) && chosen.length >= 200)}
            onChange={e => { const next = new Set(ids); e.target.checked ? next.add(p.id) : next.delete(p.id); setIds(next) }} /> {p.id} · {p.name}
        </label>)}</div>
      </details>
    </form>
    {run && <Results key={run.token} run={run} />}
  </div>
}

function App() {
  const [route, setRoute] = useState('Dashboard')
  const [data, setData] = useState(null)
  const [failure, setFailure] = useState('')
  const [run, setRun] = useState(null)
  const refresh = async () => { setData(await api('/inventory')); setFailure('') }
  useEffect(() => { refresh().catch(e => setFailure(e.message)) }, [])
  return <div className="layout">
    <aside><div className="brand"><span className="mark" aria-hidden="true">◈</span><div>CargoFit <strong>3D</strong><small>DAA PROJECT</small></div></div>
      <nav aria-label="Main navigation">{routes.map((name, i) =>
        <button key={name} className={route === name ? 'active' : ''} aria-current={route === name ? 'page' : undefined}
          onClick={() => { setRoute(name); window.scrollTo(0, 0) }}><span aria-hidden="true">{icons[i]}</span>{name}</button>)}</nav>
    </aside>
    <main><header className="page-head"><h1>{route}</h1><p>{descriptions[route]}</p></header>
      {failure && <div className="error" role="alert">Could not load inventory. {failure} <button onClick={() => refresh().catch(e => setFailure(e.message))}>Retry</button></div>}
      {!data && !failure && <p role="status">Loading inventory…</p>}
      {data && <>
        {route === 'Dashboard' && <Dashboard data={data} run={run} go={() => setRoute('Optimization Studio')} />}
        {route === 'Trucks' && <Inventory key="trucks" trucks items={data.trucks} reload={refresh} />}
        {route === 'Cargo' && <Inventory key="cargo" items={data.cargo} fleet={data.trucks} reload={refresh} />}
        {route === 'Optimization Studio' && <Studio data={data} run={run} onRun={value => setRun({ ...value, token: performance.now() })} />}
        {route === 'Algorithm Guide' && <AlgorithmGuide />}
      </>}
    </main>
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
