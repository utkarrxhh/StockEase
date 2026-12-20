// Authentication: Supabase Auth wrappers + the sign-in screen.
const AUTH = (() => {
  let mode = 'login', el = s => document.querySelector(s);
  const T = { login: ['Sign in', 'Sign in'], register: ['Create account', 'Create account'], reset: ['Reset password', 'Send reset link'], newpw: ['Choose a new password', 'Update password'] };
  const err = m => { el('#aer').textContent = m || ''; el('#aer').classList.remove('ok'); };
  const set = m => { mode = m; el('#at').textContent = T[m][0]; el('#ab').textContent = T[m][1]; el('#apw').hidden = m === 'reset'; el('#ae').parentNode.querySelector('label').hidden = m === 'newpw'; el('#ae').hidden = m === 'newpw'; el('#ap').autocomplete = m === 'login' ? 'current-password' : 'new-password'; err(''); el('#aln').hidden = m === 'newpw'; };
  return {
    session: async () => { const { data } = await DBL.client().auth.getSession(); return data.session; },
    show(m) { set(m); el('#auth').hidden = false; el('#acf').textContent = DBL.client() ? '' : 'Supabase is not configured yet (see README). Demo mode works without it.'; },
    hide() { el('#auth').hidden = true; },
    signOut: () => DBL.client().auth.signOut(),
    bind() {
      const sb = DBL.client();
      sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') this.show('newpw'); else if (ev === 'SIGNED_OUT' && MODE === 'cloud') { leaveCloud(); this.show('login'); } });
    },
    init() {
      document.querySelectorAll('#aln a').forEach(a => a.onclick = e => { e.preventDefault(); set(a.dataset.a); });
      el('#ad').onclick = () => enterDemo();
      el('#af').onsubmit = async e => {
        e.preventDefault();
        const sb = DBL.client(), email = el('#ae').value.trim(), pw = el('#ap').value;
        if (!sb) return err('Supabase is not configured yet. Use demo mode or see the README.');
        if (mode !== 'newpw' && !/^\S+@\S+\.\S+$/.test(email)) return err('Enter a valid email address.');
        if (mode !== 'reset' && pw.length < 8) return err('Password must be at least 8 characters.');
        const b = el('#ab'); b.disabled = true; busy(1);
        try {
          let r;
          if (mode === 'login') { r = await sb.auth.signInWithPassword({ email, password: pw }); if (r.error) throw r.error; return enterCloud(r.data.user.email); }
          if (mode === 'register') { r = await sb.auth.signUp({ email, password: pw }); if (r.error) throw r.error; if (r.data.session) return enterCloud(email); err(''); el('#aer').textContent = 'Account created. Check your email to confirm, then sign in.'; el('#aer').classList.add('ok'); return; }
          if (mode === 'reset') { r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); if (r.error) throw r.error; el('#aer').textContent = 'If that email exists, a reset link is on its way.'; el('#aer').classList.add('ok'); return; }
          if (mode === 'newpw') { r = await sb.auth.updateUser({ password: pw }); if (r.error) throw r.error; const s = await this.session(); return enterCloud(s.user.email); }
        } catch (x) { err(/fetch/i.test(x.message) ? 'Network problem. Check your connection.' : x.message); }
        finally { b.disabled = false; busy(-1); }
      };
    }
  };
})();
AUTH.init();
