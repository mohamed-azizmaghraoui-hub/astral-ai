import Card from './Card'

export default function ChartCard({ title, subtitle, empty, children, height = 'h-64' }) {
  return (
    <Card title={title} subtitle={subtitle}>
      {empty ? (
        <div className={`flex ${height} items-center justify-center text-sm text-slate-400`}>Aucune donnée sur la période.</div>
      ) : (
        <div className={height}>{children}</div>
      )}
    </Card>
  )
}
