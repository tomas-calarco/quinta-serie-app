// El logo: cuatro palotes y el quinto, en azul, que los cruza
export default function Palotes({ alto = 32 }) {
  return (
    <svg width={alto * 1.1} height={alto} viewBox="0 0 44 40" fill="none" strokeWidth="5" aria-hidden="true">
      <path className="palotes__rayas" d="M7 3v34M17 3v34M27 3v34M37 3v34" />
      <path className="palotes__quinta" d="M1 31 43 9" />
    </svg>
  )
}
