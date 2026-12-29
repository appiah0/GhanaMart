import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Demo mode: sample data when Supabase is not set up
function demo() {
  const pic = e => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="68" font-size="54" text-anchor="middle">${e}</text></svg>`)
  const item = (id, category_id, name, e, price) => ({ id, category_id, name, active: true, images: [pic(e)],
    description: 'Sample product for preview only.', variants: [{ id, name: 'Standard', price, stock: 5 }] })
  const tables = {
    categories: [{ id: 1, name: 'Electronics' }, { id: 2, name: 'Fashion' }, { id: 3, name: 'Home' }],
    products: [item(1, 1, 'Smartphone', '📱', 1200), item(2, 1, 'Headphones', '🎧', 150),
      item(3, 2, 'Sneakers', '👟', 280), item(4, 3, 'Blender', '🥤', 320)],
    zones: []
  }
  const off = async () => ({ data: {}, error: { message: 'Demo mode: connect Supabase to use this.' } })
  return {
    from: t => { const q = { select: () => q, order: () => q, eq: () => q, then: done => done({ data: tables[t] || [], error: null }) }; return q },
    rpc: off,
    auth: { signUp: off, signInWithPassword: off,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) }
  }
}

export const db = url && key ? createClient(url.trim(), key.trim()) : demo()
export const cedi = n => 'GH₵ ' + Number(n).toFixed(2)
export const STATUSES = ['Placed','Confirmed','Packed','Out for delivery','Delivered','Cancelled']
export async function run(q) { const { data, error } = await q; if (error) { alert(error.message); throw error } return data }
