import { lazy, Suspense, useEffect, useState } from 'react'
import { api } from './api'

const Chart = lazy(() => import('./Chart'))

function useRun() {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setMsg(''); try { await f() } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) } }
  const status = <>{busy && <p role="status">Đang xử lý…</p>}{msg && <p role="alert">{msg}</p>}</>
  return { busy, run, status, setMsg }
}

function useRecords(kind: string, run: (f: () => Promise<unknown>) => void) {
  const [list, setList] = useState<any[]>([])
  const load = async () => setList(await api('/records?kind=' + kind))
  useEffect(() => { run(load) }, [])
  return { list, load,
    add: async (r: object) => { await api('/records', 'POST', { kind, ...r }); await load() },
    toggle: (r: any) => run(async () => { await api('/records/' + r.id, 'PUT', { ...r, done: !r.done }); await load() }),
    remove: (r: any) => run(async () => { await api('/records/' + r.id, 'DELETE'); await load() }) }
}

function List({ r }: { r: ReturnType<typeof useRecords> }) {
  return <>{r.list.length === 0 && <p className="muted">Chưa có mục nào.</p>}{r.list.map(x => <div key={x.id} className="flex gap-2 items-start">
    <input type="checkbox" className="w-auto!" checked={x.done} onChange={() => r.toggle(x)} />
    <span className="flex-1 whitespace-pre-wrap">{x.title} {x.due && x.due.replace('T', ' ')}{x.data?.text && '\n' + x.data.text}</span>
    <button onClick={() => r.remove(x)}>Xóa</button></div>)}</>
}

const MODES: Record<string, [string, string[]]> = {
  interview: ['Luyện phỏng vấn', ['HR', 'Kỹ thuật', 'AI Engineer', 'Web Developer', 'SQL', 'Tiếng Anh cơ bản']],
  chat: ['Chatbot', []],
  email: ['Email', ['Tiếng Việt, chuyên nghiệp', 'Tiếng Anh, chuyên nghiệp', 'Ngắn gọn', 'Sinh viên', 'Intern', 'Fresher']],
  cv: ['Tối ưu CV', ['Tiếng Việt', 'Dịch sang tiếng Anh']],
  plan: ['Lộ trình học', ['7 ngày', '30 ngày', '90 ngày']],
}

export function Assistant() {
  const { busy, run, status, setMsg } = useRun()
  const [mode, setMode] = useState('interview'), [opt, setOpt] = useState('HR')
  const [text, setText] = useState(''), [job, setJob] = useState(''), [useCv, setUseCv] = useState(false)
  const [out, setOut] = useState(''), [question, setQuestion] = useState(''), [asked, setAsked] = useState<string[]>([])
  const [chat, setChat] = useState('')
  const tasks = useRecords('task', run), drafts = useRecords('draft', run)
  const call = async (m: string, input: string) => (await api('/ai', 'POST', { mode: m, input: input.slice(-20000), job, use_cv: useCv })).text as string
  const pick = (m: string) => { setMode(m); setOpt(MODES[m][1][0] ?? ''); setOut(''); setText(''); setQuestion('') }

  const go = () => run(async () => {
    if (mode === 'chat') { const h = `${chat}\nTôi: ${text}`; const a = await call('chat', h); setChat(`${h}\nTrợ lý: ${a}`); setText('') }
    else if (mode === 'interview') { const q = await call('interview', `${opt}. Đã hỏi: ${asked.join(' | ')}`); setQuestion(q); setAsked([...asked, q]); setOut(''); setText('') }
    else setOut(await call(mode, `${opt}. ${text}`))
  })

  return <section className="card">
    <div className="flex gap-2 flex-wrap">{Object.entries(MODES).map(([k, v]) => <button key={k} disabled={busy} aria-pressed={k === mode} className={k === mode ? 'ring-2 ring-indigo-300' : ''} onClick={() => pick(k)}>{v[0]}</button>)}</div>
    {status}
    {MODES[mode][1].length > 0 && <select value={opt} onChange={e => setOpt(e.target.value)}>{MODES[mode][1].map(o => <option key={o}>{o}</option>)}</select>}
    <label className="flex gap-2"><input type="checkbox" className="w-auto!" checked={useCv} onChange={e => setUseCv(e.target.checked)} />Cho phép AI đọc CV đã lưu</label>
    {(mode === 'email' || mode === 'cv') && <textarea rows={5} placeholder="Tin tuyển dụng" value={job} onChange={e => setJob(e.target.value)} />}
    {mode === 'chat' && <p className="whitespace-pre-wrap">{chat}</p>}
    {question && <p className="font-bold whitespace-pre-wrap">{question}</p>}
    <textarea rows={4} placeholder={mode === 'interview' ? 'Câu trả lời của bạn' : mode === 'plan' ? 'Kỹ năng cần học, ví dụ: SQL, React' : 'Nội dung yêu cầu'} value={text} onChange={e => setText(e.target.value)} />
    <div className="flex gap-2">
      <button disabled={busy || (mode === 'chat' && !text.trim())} onClick={go}>{mode === 'interview' ? (question ? 'Câu tiếp theo' : 'Bắt đầu') : mode === 'chat' ? 'Gửi' : 'Tạo'}</button>
      {question && <button disabled={busy || !text.trim()} onClick={() => run(async () => setOut(await call('feedback', `Câu hỏi: ${question}\nTrả lời: ${text}`)))}>Chấm câu trả lời</button>}
    </div>
    {out && <p className="whitespace-pre-wrap">{out}</p>}
    {out && mode === 'email' && <button onClick={() => run(async () => { await drafts.add({ title: opt, data: { text: out } }); setMsg('Đã lưu nháp.') })}>Lưu bản nháp</button>}
    {out && mode === 'plan' && <button disabled={busy} onClick={() => run(async () => { for (const l of out.split('\n').filter(l => l.trim())) await tasks.add({ title: l.slice(0, 500) }); setOut('') })}>Lưu thành checklist</button>}
    {mode === 'plan' && <List r={tasks} />}
    {mode === 'email' && <List r={drafts} />}
  </section>
}

export function Reminders() {
  const { run, status } = useRun()
  const r = useRecords('reminder', run)
  return <section className="card">{status}
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); const f = e.currentTarget; run(async () => { await r.add(Object.fromEntries(new FormData(f))); f.reset() }) }}>
      <input name="title" required placeholder="Ví dụ: Phỏng vấn, hạn nộp CV, gửi follow-up" /><input name="due" type="datetime-local" required /><button>Thêm lịch nhắc</button>
    </form><List r={r} /></section>
}

export function Dashboard({ apps, go }: { apps: any[], go: (tab: string) => void }) {
  const { run, status } = useRun()
  const r = useRecords('reminder', run)
  const [by, setBy] = useState('m')
  const count = (s: string) => apps.filter(a => a.status === s).length
  const sent = apps.filter(a => a.status !== 'Đã lưu' && a.status !== 'Chuẩn bị ứng tuyển')
  const scores = apps.filter(a => a.score != null)
  const groups: Record<string, number> = {}
  sent.forEach(a => { const v = a.applied_date || a.created_at; const d = new Date(v); d.setDate(d.getDate() - (d.getDay() + 6) % 7); const k = by === 'm' ? v.slice(0, 7) : d.toLocaleDateString('sv'); groups[k] = (groups[k] ?? 0) + 1 })
  const states = [...new Set<string>(apps.map(a => a.status))]
  return <>{status}
    <div className="hero"><div><h3>Hôm nay bạn muốn làm gì?</h3><p>Bạn đang theo dõi {apps.length} công việc.</p></div>
      <div>{[['Phân tích tin mới', 'Phân tích tin'], ['Cập nhật CV', 'Hồ sơ & CV'], ['Luyện phỏng vấn', 'Trợ lý AI']].map(([l, t]) => <button key={l} onClick={() => go(t)}>{l}</button>)}</div></div>
    <div className="stats">{([['Công việc đã lưu', apps.length], ['Đã ứng tuyển', sent.length], ['Mời phỏng vấn', count('Được mời phỏng vấn')], ['Trúng tuyển', count('Trúng tuyển')], ['Bị từ chối', count('Bị từ chối')], ['Điểm trung bình', scores.length ? Math.round(scores.reduce((t, a) => t + a.score, 0) / scores.length) : '–']] as const).map(([l, v]) => <div key={l}><b>{v}</b>{l}</div>)}</div>
    <div className="grid2">
      <section className="card"><h3>Hồ sơ đã ứng tuyển</h3>
        <select value={by} onChange={e => setBy(e.target.value)}><option value="m">Theo tháng</option><option value="w">Theo tuần</option></select>
        {sent.length ? <Suspense fallback={<p>Đang tải biểu đồ…</p>}><Chart data={Object.entries(groups).sort().map(([m, n]) => ({ m, n }))} /></Suspense> : <p className="muted">Đổi trạng thái một công việc sang “Đã ứng tuyển” để thấy biểu đồ.</p>}</section>
      <section className="card"><h3>Theo trạng thái</h3>{!apps.length && <p className="muted">Chưa có công việc nào.</p>}
        {states.map(s => <div key={s}>{s}: {count(s)}<progress max={apps.length} value={count(s)} /></div>)}</section>
      <section className="card"><h3>Công việc mới lưu</h3>{!apps.length && <p className="muted">Phân tích một tin rồi bấm Lưu công việc.</p>}
        {apps.slice(0, 5).map(a => <p key={a.id}><b>{a.position}</b><br /><span className="muted">{a.company}, {a.status}</span></p>)}
        <button onClick={() => go('Ứng tuyển')}>Xem tất cả</button></section>
      <section className="card"><h3>Lịch chưa hoàn thành</h3><List r={{ ...r, list: r.list.filter(x => !x.done) }} /><button onClick={() => go('Nhắc lịch')}>Thêm lịch</button></section>
    </div></>
}
