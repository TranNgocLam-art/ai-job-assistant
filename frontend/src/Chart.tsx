import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
export default function Chart({ data }: { data: { m: string, n: number }[] }) {
  return <ResponsiveContainer width="100%" height={220}><BarChart data={data}><XAxis dataKey="m" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="n" name="Hồ sơ" fill="#6366f1" /></BarChart></ResponsiveContainer>
}
