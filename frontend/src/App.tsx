import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import Login from './Login'
import { api } from './api'
import { Assistant, Dashboard, Reminders } from './Tools'

const STATUSES = ['Đã lưu','Chuẩn bị ứng tuyển','Đã ứng tuyển','Đang chờ phản hồi','Được mời phỏng vấn','Đã phỏng vấn','Trúng tuyển','Bị từ chối']
const LABELS: Record<string,string> = { company:'Công ty', position:'Vị trí', location:'Địa điểm', salary:'Lương', experience:'Kinh nghiệm', english:'Tiếng Anh', degree:'Bằng cấp', skills:'Kỹ năng', hours:'Thời gian làm', benefits:'Quyền lợi', deadline:'Hạn nộp', intern:'Tuyển Intern', student_fit:'Hợp sinh viên' }

function App() {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  const [tab, setTab] = useState('Dashboard')
  const [job, setJob] = useState(''), [cv, setCv] = useState('')
  const [info, setInfo] = useState<any>(null), [match, setMatch] = useState<any>(null), [mail, setMail] = useState('')
  const [q, setQ] = useState('')
  const [apps, setApps] = useState<any[]>([])
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  async function run(f: () => Promise<unknown>) {
    setBusy(true); setMsg('')
    try { await f() } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }
  const load = async () => setApps(await api('/applications'))
  useEffect(() => { run(async () => { setCv((await api('/profile')).cv_text); await load() }) }, [])
  const update = (a: any, patch: object) => run(async () => { await api('/applications/' + a.id, 'PUT', { ...a, ...patch }); await load() })

  return <><pre className="hidden print:block whitespace-pre-wrap font-sans text-black">{cv}</pre>
  <div className="shell md:flex min-h-screen print:hidden">
    <nav className="side">
      <h1><i>AI</i>Job Assistant</h1>
      {['Dashboard','Phân tích tin','Hồ sơ & CV','Ứng tuyển','Trợ lý AI','Nhắc lịch','Cài đặt'].map(t => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'on' : ''} aria-current={tab === t ? 'page' : undefined}>{t}</button>)}
    </nav>
    <main className="page">
      <h2 className="title">{tab}</h2>
      {busy && <p role="status">Đang xử lý…</p>}
      {msg && <p role="alert" className="text-red-600">{msg}</p>}
      {tab === 'Phân tích tin' && <div className="card">
        <label className="block">Hoặc tải file, ảnh tin tuyển dụng<input type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (!f) return; const fd = new FormData(); fd.append('file', f); e.target.value = ''; run(async () => { setJob((await api('/extract','POST',fd)).text); setInfo(null); setMatch(null); setMail('') }) }} /></label>
        <textarea rows={8} placeholder="Dán nội dung tin tuyển dụng" value={job} onChange={e => { setJob(e.target.value); setInfo(null); setMatch(null); setMail('') }} />
        <div className="flex gap-2 flex-wrap">
          <button disabled={busy} onClick={() => run(async () => setInfo(await api('/analyze','POST',{text:job})))}>Phân tích</button>
          <button disabled={busy} onClick={() => run(async () => setMatch(await api('/match','POST',{text:job})))}>Chấm điểm CV</button>
          <button disabled={busy} onClick={() => run(async () => setMail((await api('/email','POST',{text:job})).text))}>Viết email</button>
        </div>
        {info && <>
          <dl>{Object.entries(LABELS).map(([k,l]) => <div key={k} className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-700 py-1"><dt>{l}</dt><dd className="col-span-2">{String(info[k])}</dd></div>)}</dl>
          <button disabled={busy} onClick={() => run(async () => { await api('/applications','POST',{company:info.company,position:info.position,analysis:info,score:match?.score ?? null}); await load(); setMsg('Đã lưu vào mục Ứng tuyển.') })}>Lưu công việc</button>
        </>}
        {match && <section><p className="font-bold">Độ phù hợp: {match.score}/100 (không phải xác suất trúng tuyển)</p><div className="ring" style={{ background: `conic-gradient(var(--violet) ${match.score}%, var(--line) 0)` }}><b>{match.score}</b></div>
          <p>Đã đáp ứng: {match.matched.join(', ')}</p><p>Còn thiếu: {match.missing.join(', ')}</p><p>{match.advice}</p>{Object.entries({experience_gap:'Kinh nghiệm còn thiếu',english:'Tiếng Anh',student_fit:'Hợp sinh viên',strengths:'Điểm mạnh',improvements:'Cần cải thiện',should_apply:'Có nên ứng tuyển'}).map(([k,l]) => <p key={k}><b>{l}:</b> {match[k]}</p>)}</section>}
        {mail && <><textarea rows={12} value={mail} onChange={e => setMail(e.target.value)} /><button onClick={() => run(async () => { await navigator.clipboard.writeText(mail); setMsg('Đã sao chép.') })}>Sao chép</button></>}
      </div>}
      {tab === 'Hồ sơ & CV' && <div className="card">
        <label>Tải CV (PDF, DOCX, TXT)<input type="file" accept=".pdf,.docx,.txt" onChange={e => { const f = e.target.files?.[0]; if (!f) return; const fd = new FormData(); fd.append('file', f); run(async () => setCv((await api('/cv','POST',fd)).cv_text)) }} /></label>
        <textarea rows={16} placeholder="Hoặc nhập học vấn, kỹ năng, dự án…" value={cv} onChange={e => setCv(e.target.value)} />
        <div className="flex gap-2">
          <button disabled={busy} onClick={() => run(async () => { await api('/profile','PUT',{cv_text:cv}); setMsg('Đã lưu hồ sơ.') })}>Lưu hồ sơ</button>
          <button disabled={!cv.trim()} onClick={() => window.print()}>Xuất PDF</button>
          <button className="danger" onClick={e => { const b = e.currentTarget; if (b.dataset.sure) run(async () => { await api('/data','DELETE'); setCv(''); setApps([]) }); else { b.dataset.sure = '1'; b.textContent = 'Bấm lần nữa để xóa hết' } }}>Xóa dữ liệu</button>
        </div>
      </div>}
      {tab === 'Ứng tuyển' && <>
        <p>Đã lưu: {apps.length}. Được mời phỏng vấn: {apps.filter(a => a.status === 'Được mời phỏng vấn').length}. Trúng tuyển: {apps.filter(a => a.status === 'Trúng tuyển').length}.</p>
        <form className="flex gap-2 flex-wrap" onSubmit={e => { e.preventDefault(); const f = e.currentTarget; run(async () => { await api('/applications','POST',Object.fromEntries(new FormData(f))); f.reset(); await load() }) }}>
          <input name="company" placeholder="Công ty" required /><input name="position" placeholder="Vị trí" required /><button>Thêm công việc</button>
        </form>
        <input placeholder="Tìm theo công ty, vị trí, địa điểm, lương, hình thức" value={q} onChange={e => setQ(e.target.value)} />
        {apps.filter(a => JSON.stringify([a.company,a.position,a.note,a.analysis]).toLowerCase().includes(q.toLowerCase())).map(a => <article key={a.id} className="card">
          <b>{a.position}, {a.company}</b>{a.score != null && <span> ({a.score}/100)</span>}
          <select value={a.status} onChange={e => update(a, {status:e.target.value})}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
          <input defaultValue={a.note} placeholder="Ghi chú: ngày nộp, lịch phỏng vấn, link" onBlur={e => update(a, {note:e.target.value})} />
          <details><summary>Chi tiết</summary><div className="space-y-2 pt-2">
            {([['company','Công ty','text'],['position','Vị trí','text'],['applied_date','Ngày ứng tuyển','date'],['interview_at','Lịch phỏng vấn','datetime-local'],['link','Link tuyển dụng','url'],['contact_email','Email liên hệ','email']] as const).map(([k,l,t]) => <label key={k} className="block">{l}<input type={t} defaultValue={a[k]} onBlur={e => e.target.value !== a[k] && update(a, {[k]:e.target.value})} /></label>)}
            <button onClick={() => update(a, {cv_sent: cv})}>Đính kèm CV hiện tại</button>
            {a.cv_sent && <pre className="whitespace-pre-wrap font-sans">{a.cv_sent}</pre>}
          </div></details>
          <button className="danger" onClick={() => run(async () => { await api('/applications/' + a.id,'DELETE'); await load() })}>Xóa</button>
        </article>)}
      </>}
      {tab === 'Cài đặt' && <div className="space-y-3">
        <button onClick={() => { const d = !dark; setDark(d); document.documentElement.classList.toggle('dark', d); localStorage.setItem('theme', d ? 'dark' : 'light') }}>{dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}</button>
        <button disabled={busy} onClick={() => run(async () => { await api('/ai/check'); setMsg('Kết nối AI thành công.') })}>Kiểm tra kết nối AI</button>
        <form className="space-y-2" onSubmit={e => { e.preventDefault(); const f = e.currentTarget; run(async () => { await api('/auth/password','POST',Object.fromEntries(new FormData(f))); location.reload() }) }}>
          <input name="old" type="password" placeholder="Mật khẩu cũ" required /><input name="new" type="password" placeholder="Mật khẩu mới (từ 8 ký tự)" minLength={8} required /><button>Đổi mật khẩu</button>
        </form>
        <button onClick={() => run(async () => { await api('/auth/logout','POST'); location.reload() })}>Đăng xuất</button>
      </div>}
      {tab === 'Dashboard' && <Dashboard apps={apps} go={setTab} />}
      <div hidden={tab !== 'Trợ lý AI'}><Assistant /></div>
      {tab === 'Nhắc lịch' && <Reminders />}
    </main>
  </div></>
}
function Root() {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => { api('/profile').then(() => setOk(true), () => setOk(false)) }, [])
  if (ok === null) return <p className="p-4">Đang tải…</p>
  return ok ? <App /> : <Login onDone={() => setOk(true)} />
}
const theme = localStorage.getItem('theme')
document.documentElement.classList.toggle('dark', theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches)
createRoot(document.getElementById('root')!).render(<Root />)
