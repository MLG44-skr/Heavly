import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Spinner } from '../components/ui'

/** Wejście z linku/QR: dołącza do imprezy i przenosi na jej stronę. */
export default function JoinParty() {
  const { code } = useParams()
  const nav = useNavigate()
  const [err, setErr] = useState('')
  const once = useRef(false)
  useEffect(() => {
    if (once.current) return
    once.current = true
    void supabase.rpc('join_party', { code: code ?? '' }).then(({ data, error }) => {
      if (error) setErr(error.message)
      else nav(`/party/${data}`, { replace: true })
    })
  }, [code, nav])
  if (!err) return <Spinner />
  return <div className="glass p-6 text-center"><p className="mb-3">{err}</p><Link to="/party" className="btn btn-primary">Do imprez</Link></div>
}
