// Data layer: maps between the app's field names and the PostgreSQL columns.
const DBL = (() => {
  let sb = null;
  const T = { products: 'products', cats: 'categories', sups: 'suppliers' };
  const D = t => +new Date(t);
  const from = {
    products: r => ({ id: r.id, name: r.name, sku: r.sku, desc: r.description || '', cat: r.category_id, sup: r.supplier_id, cost: +r.purchase_cost, price: +r.selling_price, qty: r.quantity, thr: r.reorder_threshold, arch: r.archived, created: D(r.created_at), updated: D(r.updated_at) }),
    cats: r => ({ id: r.id, name: r.name }),
    sups: r => ({ id: r.id, name: r.name, company: r.company || '', email: r.email || '', phone: r.phone || '', address: r.address || '', contact: r.contact_person || '' }),
    moves: r => ({ id: r.id, pid: r.product_id, name: r.product_name, type: r.type, qty: r.quantity, prev: r.previous_quantity, next: r.new_quantity, reason: r.reason || '—', at: D(r.created_at), user: r.user_email || '' })
  };
  const to = {
    products: p => ({ id: p.id, name: p.name, sku: p.sku, description: p.desc, category_id: p.cat || null, supplier_id: p.sup || null, purchase_cost: p.cost, selling_price: p.price, reorder_threshold: p.thr, archived: !!p.arch }),
    cats: c => ({ id: c.id, name: c.name }),
    sups: s => ({ id: s.id, name: s.name, company: s.company, email: s.email, phone: s.phone, address: s.address, contact_person: s.contact })
  };
  const ok = r => { if (r.error) throw r.error; return r.data; };
  return {
    init() {
      const c = window.STOCKEASE_CONFIG || {};
      if (!c.SUPABASE_URL || !c.SUPABASE_PUBLISHABLE_KEY || !window.supabase) return false;
      sb = window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      return true;
    },
    client: () => sb,
    async loadAll() {
      const [p, c, s, m] = await Promise.all([
        sb.from('products').select('*').order('created_at', { ascending: false }),
        sb.from('categories').select('*').order('name'),
        sb.from('suppliers').select('*').order('name'),
        sb.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(500)]);
      return { products: ok(p).map(from.products), cats: ok(c).map(from.cats), sups: ok(s).map(from.sups), moves: ok(m).map(from.moves) };
    },
    async write(key, row, isNew) {
      const r = to[key](row), q = sb.from(T[key]);
      if (isNew) return ok(await q.insert(r));          // quantity is never sent: stock changes only via record_stock_movement()
      const { id, ...rest } = r; return ok(await q.update(rest).eq('id', id));
    },
    async remove(key, id) { return ok(await sb.from(T[key]).delete().eq('id', id)); },
    async move(pid, type, qty, reason) { return ok(await sb.rpc('record_stock_movement', { p_product_id: pid, p_type: type, p_quantity: qty, p_reason: reason || '' })); },
    msg(e) {
      const c = e && e.code, m = (e && e.message) || '';
      if (c === '23505') return /sku/i.test(m) ? 'That SKU already exists in your inventory.' : 'That name already exists.';
      if (c === '23503') return 'This record is still used by other records.';
      if (c === '23514') return 'A value is out of range (stock and prices cannot be negative).';
      if (c === '42501' || /JWT|expired/i.test(m)) return 'Your session expired or you lack permission. Please sign in again.';
      if (c === 'P0001') return m;
      if (/fetch|network/i.test(m)) return 'Network problem. Check your connection and try again.';
      return 'Database error: ' + (m || 'unknown');
    }
  };
})();
