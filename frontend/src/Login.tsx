import { useEffect, useState } from 'react'
import { api } from './api'

export default function Login({ onDone }: { onDone: () => void }) {
  const [signup, setSignup] = useState(false), [show, setShow] = useState(false), [busy, setBusy] = useState(false)
  const [err, setErr] = useState(location.search.includes('loi=oauth') ? 'Đăng nhập mạng xã hội không thành công. Hãy thử lại.' : '')
  const [on, setOn] = useState<Record<string, boolean>>({})
  useEffect(() => { api('/auth/providers').then(setOn, () => setErr('Không kết nối được máy chủ.')) }, [])
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (signup && d.password !== d.confirm) return setErr('Hai mật khẩu chưa khớp.')
    setBusy(true); setErr('')
    try { await api('/auth/' + (signup ? 'register' : 'login'), 'POST', { email: d.email, password: d.password }); onDone() }
    catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  const type = show ? 'text' : 'password'
  return <div className="auth">
    <aside>
      <h1>AI Job Assistant</h1>
      <p className="lead">Đọc kỹ tin tuyển dụng, biết mình còn thiếu gì, rồi ứng tuyển có chuẩn bị.</p>
      <ul><li>Phân tích tin và chấm độ phù hợp của CV</li><li>Luyện phỏng vấn từng câu với AI</li><li>Theo dõi hồ sơ và lịch phỏng vấn</li></ul>
    </aside>
    <main>
      <h2>{signup ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
      {['google', 'facebook'].map(p => <button key={p} type="button" className={'social ' + p} disabled={!on[p]} onClick={() => location.assign(`/api/auth/oauth/${p}/start`)}>
        <i aria-hidden>{p === 'google' ? 'G' : 'f'}</i>Tiếp tục với {p === 'google' ? 'Google' : 'Facebook'}{!on[p] && ' (chưa cấu hình)'}</button>)}
      <p className="or">hoặc dùng email</p>
      <form onSubmit={submit}>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Mật khẩu<input name="password" type={type} minLength={8} autoComplete={signup ? 'new-password' : 'current-password'} required /></label>
        {signup && <label>Nhập lại mật khẩu<input name="confirm" type={type} minLength={8} autoComplete="new-password" required /></label>}
        <label className="check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />Hiện mật khẩu</label>
        {err && <p role="alert">{err}</p>}
        <button disabled={busy}>{busy ? 'Đang xử lý…' : signup ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
      </form>
      <button type="button" className="link" onClick={() => { setSignup(!signup); setErr('') }}>{signup ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}</button>
      <a href="/privacy.html">Chính sách quyền riêng tư</a>
    </main>
  </div>
}
