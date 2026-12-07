import PageHeader from '../components/PageHeader'

export default function ComingSoon({ title, day, description }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
        <p className="font-medium text-slate-700">Page en préparation</p>
        <p className="mt-1 text-sm">{description}</p>
        <p className="mt-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-medium">Prévue au plan : {day}</p>
      </div>
    </>
  )
}
