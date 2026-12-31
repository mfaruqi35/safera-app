import { useNeon } from './useNeon'

export default function SaferaBrand() {
  const neon = useNeon()
  return (
    <span className="safera-brand">
      <img src={neon ? '/safera-neon.svg' : '/safera-emerald.svg'} width="34" height="34" alt="" />
      <span>SAFERA</span>
    </span>
  )
}
