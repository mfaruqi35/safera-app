import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Plus, SquarePen, Trash2 } from 'lucide-react'
import {
  kinds, statuses, type FollowUp, type FollowUpStore, type Fields,
} from './useFollowUps'
import './FollowUps.css'

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' })

function Editor({ record, onSave, onCancel }: {
  record?: FollowUp
  onSave: (fields: Fields) => void
  onCancel: () => void
}) {
  const [error, setError] = useState('')
  const first = useRef<HTMLSelectElement>(null)
  useEffect(() => { first.current?.focus() }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    const kind = kinds.find(value => value === values.get('kind'))
    const status = statuses.find(value => value === values.get('status'))
    const date = form.elements.namedItem('date') as HTMLInputElement
    if (!kind || !status || !date.validity.valid) {
      setError(!kind ? 'Pilih jenis tindak lanjut.' : !status ? 'Pilih status.' : 'Periksa kembali tanggal rencana.')
      form.querySelector<HTMLElement>(':invalid')?.focus()
      return
    }
    setError('')
    onSave({ kind, status, date: date.value, notes: String(values.get('notes') ?? '').trim() })
  }

  return <form noValidate onSubmit={submit} aria-label={record ? 'Ubah tindak lanjut' : 'Tambah tindak lanjut'}
    onInput={() => setError('')} onKeyDown={e => { if (e.key === 'Escape') onCancel() }}>
      <label>Jenis tindak lanjut
        <select ref={first} name="kind" required defaultValue={record?.kind ?? ''}>
          <option value="">Pilih jenis tindakan</option>
          {kinds.map(kind => <option key={kind}>{kind}</option>)}
        </select>
      </label>
      <label>Status
        <select name="status" required defaultValue={record?.status ?? statuses[0]}>
          {statuses.map(status => <option key={status}>{status}</option>)}
        </select>
      </label>
      <label>Tanggal rencana (opsional)
        <input type="date" name="date" min="0001-01-01" max="9999-12-31" defaultValue={record?.date} />
      </label>
      <label>Catatan (opsional)
        <textarea name="notes" rows={3} maxLength={1000} defaultValue={record?.notes}
          placeholder="Rencana atau temuan tanpa data pribadi" />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="follow-actions">
        <button type="button" className="secondary" onClick={onCancel}>Batal</button>
        <button type="submit" className="primary">{record ? 'Simpan perubahan' : 'Simpan'}</button>
      </div>
  </form>
}

function RecordDetail({ record, edit, remove }: {
  record: FollowUp
  edit?: () => void
  remove: () => void
}) {
  return <article>
    <h4>{record.kind}</h4>
    <span className="follow-status">{record.status}</span>
    <p>Tanggal rencana <strong>{record.date ? dateFormat.format(new Date(record.date + 'T00:00:00')) : 'Belum ditentukan'}</strong></p>
    <p className="follow-notes">{record.notes || 'Belum ada catatan'}</p>
    <div className="follow-actions">
      {edit && <button className="secondary" onClick={edit}><SquarePen size={16} />Ubah tindak lanjut</button>}
      <button className="remove-action" onClick={remove} aria-label="Hapus tindak lanjut" title="Hapus tindak lanjut">
        <Trash2 size={17} />{!edit && 'Hapus'}
      </button>
    </div>
  </article>
}

export default function FollowUps({ corridor, store }: { corridor: string; store: FollowUpStore }) {
  const [editing, setEditing] = useState<FollowUp | 'new' | null>(null)
  const [removing, setRemoving] = useState<FollowUp>()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const items = store.items.filter(item => item.corridor === corridor)
  const active = items.find(item => item.status !== 'Selesai')
  const history = items.filter(item => item.status === 'Selesai')

  useEffect(() => {
    if (removing) dialog.current?.showModal()
  }, [removing])

  function reset() {
    setEditing(null)
    setRemoving(undefined)
    setMessage('')
    setError('')
    dialog.current?.close()
    heading.current?.focus()
  }

  function commit(fields?: Fields) {
    setError('')
    try {
      if (fields && editing) {
        store.save(corridor, fields, editing === 'new' ? undefined : editing.id)
      } else if (removing) {
        store.remove(removing.id)
      } else return
      reset()
      setMessage(!fields ? 'Tindak lanjut dihapus.' : fields.status === 'Selesai'
        ? 'Tindak lanjut selesai dan masuk riwayat.' : 'Tindak lanjut tersimpan.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Perubahan gagal disimpan. Coba lagi.')
    }
  }

  function confirm(record: FollowUp) {
    setError('')
    setMessage('')
    setRemoving(record)
  }

  return <section className="follow-ups" aria-label="Tindak lanjut">
    <h3 tabIndex={-1} ref={heading}>
      {editing === 'new' ? 'Tambah tindak lanjut' : editing ? 'Ubah tindak lanjut' : 'Tindak lanjut'}
    </h3>
    <p className="follow-scope">Catatan simulasi hanya tersimpan di tab ini.</p>
    {store.error ? <><p role="alert">{store.error}</p>
        <button className="link" onClick={store.reload}>Coba lagi</button></>
      : editing ? <Editor record={editing === 'new' ? undefined : editing} onCancel={reset} onSave={commit} />
      : <>
        {message && <p role="status">{message}</p>}
        {active ? <RecordDetail record={active} edit={() => { setMessage(''); setEditing(active) }}
          remove={() => confirm(active)} />
          : <>
            {!history.length && <p>Belum ada tindak lanjut</p>}
            <button className="primary add-action" onClick={() => { setMessage(''); setEditing('new') }}>
              <Plus size={17} />Tambah tindak lanjut
            </button>
          </>}
        {history.length > 0 && <details className="follow-history" open={!active}>
          <summary>Riwayat selesai ({history.length})</summary>
          {history.map(record => <RecordDetail key={record.id} record={record} remove={() => confirm(record)} />)}
        </details>}
      </>}
    {!removing && error && <p role="alert">{error}</p>}
    <dialog ref={dialog} aria-labelledby="delete-title" onCancel={event => {
      event.preventDefault()
      reset()
    }}>
      <h2 id="delete-title">Hapus tindak lanjut?</h2>
      <p><strong>{removing?.kind}</strong> di <strong>{corridor}</strong> akan dihapus dari simulasi ini.</p>
      {removing && error && <p role="alert">{error}</p>}
      <div className="follow-actions">
        <button className="secondary" onClick={reset}>Batal</button>
        <button className="danger" onClick={() => commit()}>Hapus</button>
      </div>
    </dialog>
  </section>
}
