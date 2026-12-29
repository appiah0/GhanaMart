import { createClient } from '@supabase/supabase-js'
export const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
export const cedi = n => 'GH₵ ' + Number(n).toFixed(2)
export const STATUSES = ['Placed','Confirmed','Packed','Out for delivery','Delivered','Cancelled']
export async function run(q) { const { data, error } = await q; if (error) { alert(error.message); throw error } return data }
