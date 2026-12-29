import { useState, useEffect } from 'react'
import { db, cedi, run, STATUSES } from './db'

async function shrink(file) {
  const img = await createImageBitmap(file), s = Math.min(1, 1000 / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height)
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.8))
}

export default function Admin({ products, cats, reload }) {
  const [orders, setOrders] = useState([]), [busy, setBusy] = useState(false)
  const getOrders = () => run(db.from('orders').select().order('id', { ascending: false })).then(setOrders)
  useEffect(() => { getOrders() }, [])
  const submit = fn => async e => {
    e.preventDefault(); const el = e.target; setBusy(true)
    try { await fn(new FormData(el)); el.reset(); await reload(); alert('Saved') } finally { setBusy(false) }
  }
  const addProduct = submit(async f => {
    const images = []
    for (const file of f.getAll('photos')) {
      const path = crypto.randomUUID() + '.jpg'
      await run(db.storage.from('products').upload(path, await shrink(file)))
      images.push(db.storage.from('products').getPublicUrl(path).data.publicUrl)
    }
    const p = await run(db.from('products').insert({ name: f.get('name'), description: f.get('description'), category_id: f.get('category'), images }).select().single())
    const variants = f.get('variants').split('\n').filter(l => l.trim()).map(l => {
      const [name, price, stock] = l.split(',').map(s => s.trim())
      return { product_id: p.id, name, price: Number(price), stock: Number(stock) }
    })
    await run(db.from('variants').insert(variants))
  })
  const edit = async v => {
    const a = prompt('Price, stock', `${v.price}, ${v.stock}`); if (!a) return
    const [price, stock] = a.split(',').map(Number)
    await run(db.from('variants').update({ price, stock }).eq('id', v.id)); reload()
  }
  return <>
    <h2>Orders</h2>
    {orders.map(o => <div className="card" key={o.id}><b>#{o.id} {o.name}: {cedi(o.total)}</b>
      {o.items.map((i, n) => <div key={n}>{i.qty} × {i.name}</div>)}
      <div>{o.zone}, {o.landmark} {o.gps}</div>
      <a href={'tel:' + o.phone}>Call</a> · <a href={'https://wa.me/233' + o.phone.slice(1)}>WhatsApp</a>
      <select value={o.status} disabled={o.status === 'Cancelled'} onChange={async e => { await run(db.from('orders').update({ status: e.target.value }).eq('id', o.id)); getOrders() }}>
        {STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>)}
    <h2>Add category</h2>
    <form className="card" onSubmit={submit(f => run(db.from('categories').insert({ name: f.get('name') })))}>
      <input name="name" placeholder="Category name" required /><button disabled={busy}>Save category</button></form>
    <h2>Add delivery zone</h2>
    <form className="card" onSubmit={submit(f => run(db.from('zones').insert(Object.fromEntries(f))))}>
      <input name="name" placeholder="Zone name" required /><input name="fee" type="number" min="0" step="0.01" placeholder="Fee (GH₵)" required /><button disabled={busy}>Save zone</button></form>
    <h2>Add product</h2>
    <form className="card" onSubmit={addProduct}>
      <input name="name" placeholder="Product name" required />
      <textarea name="description" placeholder="Description" />
      <select name="category" required><option value="">Category</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <input name="photos" type="file" accept="image/*" multiple required />
      <textarea name="variants" rows="3" placeholder={'One option per line: name, price, stock\nBlack 128GB, 1500, 4'} required />
      <button disabled={busy}>Save product</button></form>
    <h2>Stock and prices</h2>
    {products.map(p => <div className="card" key={p.id}><b>{p.name}</b>
      {p.variants.map(v => <div className="row" key={v.id}><span>{v.name}: {cedi(v.price)}, {v.stock} left</span><button onClick={() => edit(v)}>Edit</button></div>)}
      <button onClick={async () => { await run(db.from('products').update({ active: !p.active }).eq('id', p.id)); reload() }}>{p.active ? 'Hide from shop' : 'Show in shop'}</button></div>)}
  </>
}
