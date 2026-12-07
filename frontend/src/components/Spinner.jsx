export default function Spinner({ label = 'Chargement…', fullScreen = false }) {
  const content = (
    <div className="flex flex-col items-center gap-3 text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      <span className="text-sm">{label}</span>
    </div>
  )
  if (fullScreen) {
    return <div className="flex h-full min-h-screen items-center justify-center">{content}</div>
  }
  return <div className="flex justify-center py-12">{content}</div>
}
