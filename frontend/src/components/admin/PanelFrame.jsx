import AdminTopBar from './AdminTopBar'

// Bingkai detail/editor admin. variant 'page' (mobile): bilah atas dengan tombol kembali + tombol aksi
// menempel di bawah. variant 'panel' (desktop, panel kanan tampilan split): bilah judul + aksi di atas.
export default function PanelFrame({ variant, title, onBack, actions, children }) {
  if (variant === 'page') {
    return (
      <>
        <AdminTopBar title={title} onBack={onBack} />
        <div className="space-y-3 px-5 pb-32 pt-4">{children}</div>
        {actions && (
          <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2.5 border-t border-line bg-stone px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-3.5 [&>*]:flex-1">
            {actions}
          </div>
        )}
      </>
    )
  }
  return (
    <div className="rounded-2xl border border-line bg-stone px-5 pb-5">
      <div className="sticky top-0 z-[5] -mx-5 mb-3 flex items-center justify-between gap-3 rounded-t-2xl border-b border-line bg-stone/95 px-5 py-3 backdrop-blur">
        <h2 className="font-heading text-[17px] font-bold">{title}</h2>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  )
}

