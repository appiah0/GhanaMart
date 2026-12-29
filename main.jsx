import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { db, cedi, run } from './db'
import Admin from './admin'
import './style.css'

const saved = () => { try { return JSON.parse(localStorage.cart) || [] } catch { return [] } }
const form = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)) }

function App() {
  const [page, setPage] = useState('shop'), [user, setUser] = useState(null), [admin, setAdmin] = useState(false)
  const [products, setProducts] = useState([]), [cats, setCats] = useState([])
  const [cart, setCart] = useState(saved), [open, setOpen] = useState(null)
  const [q, setQ] = useState(''), [cat, setCat] = useState('')
  const load = async () => {
    setProducts(await run(db.from('products').select('*,variants(*)').order('id', { ascending: false })))
    setCats(await run(db.from('categories').select().order('name')))
  }
  useEffect(() => {
    load()
    const { data } = db.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => { user ? db.rpc('is_admin').then(r => setAdmin(!!r.data)) : setAdmin(false) }, [user])
  useEffect(() => { try { localStorage.cart = JSON.stringify(cart) } catch {} }, [cart])
  const go = p => { setOpen(null); setPage(p); load() }
  const add = (p, v) => {
    const old = cart.find(i => i.id === v.id)
    if ((old?.qty || 0) >= v.stock) return alert('No more in stock')
    setCart(old ? cart.map(i => i.id === v.id ? { ...i, qty: i.qty + 1 } : i)
      : [...cart, { id: v.id, name: `${p.name} (${v.name})`, price: v.price, qty: 1 }])
    alert('Added to cart')
  }
  const shown = products.filter(p => p.active && (!cat || p.category_id == cat) && p.name.toLowerCase().includes(q.toLowerCase()))

  return <>
    <header><b onClick={() => go('shop')}>GhanaMart</b>
      <button onClick={() => go('cart')}>Cart {cart.reduce((n, i) => n + i.qty, 0)}</button>
      <button onClick={() => go('orders')}>{user ? 'Orders' : 'Log in'}</button>
      {admin && <button onClick={() => go('admin')}>Admin</button>}
    </header>
    <main>
      {page === 'shop' && (open ? <Product p={open} add={add} back={() => setOpen(null)} /> : <>
        <input placeholder="Search GhanaMart" value={q} onChange={e => setQ(e.target.value)} />
        <select value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>
          {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <div className="grid">{shown.map(p => <div className="card" key={p.id} onClick={() => setOpen(p)}>
          <img src={p.images[0]} alt={p.name} loading="lazy" />{p.name}<br />
          <b>{p.variants.length ? 'From ' + cedi(Math.min(...p.variants.map(v => v.price))) : ''}</b></div>)}</div>
        {!shown.length && <p>No products found.</p>}
      </>)}
      {page === 'cart' && <Cart cart={cart} setCart={setCart} user={user} go={go} />}
      {page === 'orders' && (user ? <Orders /> : <Login />)}
      {page === 'admin' && admin && <Admin products={products} cats={cats} reload={load} />}
    </main>
  </>
}

function Product({ p, add, back }) {
  const [id, setId] = useState(p.variants[0]?.id), v = p.variants.find(x => x.id == id)
  return <div className="card"><a onClick={back}>Back</a>
    <div className="photos">{p.images.map(u => <img key={u} src={u} alt={p.name} />)}</div>
    <h2>{p.name}</h2><p style={{ whiteSpace: 'pre-wrap' }}>{p.description}</p>
    <select value={id} onChange={e => setId(e.target.value)}>{p.variants.map(x => <option key={x.id} value={x.id}>{x.name}: {cedi(x.price)}</option>)}</select>
    <button disabled={!v?.stock} onClick={() => add(p, v)}>{v?.stock ? 'Add to cart' : 'Out of stock'}</button></div>
}

function Login() {
  const [signup, setSignup] = useState(false)
  const send = async e => {
    const f = form(e)
    const { data, error } = signup ? await db.auth.signUp(f) : await db.auth.signInWithPassword(f)
    if (error) alert(error.message)
    else if (signup && !data.session) alert('Check your email to confirm your account.')
  }
  return <form className="card" onSubmit={send}>
    <input name="email" type="email" placeholder="Email" required />
    <input name="password" type="password" placeholder="Password" minLength="8" required />
    <button>{signup ? 'Create account' : 'Log in'}</button>
    <a onClick={() => setSignup(!signup)}>{signup ? 'I have an account' : 'Create an account'}</a></form>
}

function Cart({ cart, setCart, user, go }) {
  const [zones, setZones] = useState([]), [zone, setZone] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { run(db.from('zones').select().order('name')).then(setZones) }, [])
  const total = cart.reduce((n, i) => n + i.price * i.qty, 0), fee = Number(zones.find(z => z.id == zone)?.fee || 0)
  const order = async e => {
    const f = form(e); setBusy(true)
    const { error } = await db.rpc('place_order', { p_items: cart.map(({ id, qty }) => ({ id, qty })), p_zone: Number(zone), p_name: f.name, p_phone: f.phone, p_landmark: f.landmark, p_gps: f.gps })
    setBusy(false)
    if (error) return alert(error.message)
    setCart([]); go('orders')
  }
  if (!cart.length) return <p>Your cart is empty. <a onClick={() => go('shop')}>Start shopping</a></p>
  return <>
    {cart.map(i => <div className="card row" key={i.id}><span>{i.qty} × {i.name}<br /><b>{cedi(i.price * i.qty)}</b></span>
      <button onClick={() => setCart(cart.filter(x => x.id !== i.id))}>Remove</button></div>)}
    {!user ? <><p>Log in to check out.</p><Login /></> : <form className="card" onSubmit={order}>
      <input name="name" placeholder="Full name" required />
      <input name="phone" type="tel" placeholder="Phone, e.g. 0241234567" pattern="0[0-9]{9}" required />
      <select value={zone} onChange={e => setZone(e.target.value)} required><option value="">Choose delivery zone</option>
        {zones.map(z => <option key={z.id} value={z.id}>{z.name}: {cedi(z.fee)}</option>)}</select>
      <input name="landmark" placeholder="Area and nearest landmark" required />
      <input name="gps" placeholder="GhanaPostGPS address (optional)" />
      <p><b>Total: {cedi(total + fee)}</b>, paid cash on delivery</p>
      <button disabled={busy}>Place order</button></form>}
  </>
}

function Orders() {
  const [orders, setOrders] = useState(null)
  useEffect(() => {
    const get = async () => {
      const { data: { user } } = await db.auth.getUser()
      setOrders(await run(db.from('orders').select().eq('user_id', user.id).order('id', { ascending: false })))
    }
    get(); const t = setInterval(get, 20000); return () => clearInterval(t)
  }, [])
  return <>{orders?.map(o => <div className="card" key={o.id}><b>Order #{o.id}: {o.status}</b>
    {o.items.map((i, n) => <div key={n}>{i.qty} × {i.name}</div>)}<div>{cedi(o.total)}</div></div>)}
    {orders?.length === 0 && <p>No orders yet.</p>}
    <button onClick={() => db.auth.signOut()}>Log out</button></>
}

createRoot(document.getElementById('root')).render(<App />)
