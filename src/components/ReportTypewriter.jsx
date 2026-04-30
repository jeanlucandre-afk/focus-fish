import { useState, useEffect, useRef } from 'react'

export default function ReportTypewriter({ text, speed = 25, onDone, cursor = '▎', className = '' }) {
  const [displayed, setDisplayed] = useState('')
  const [done, setDone] = useState(false)
  const idxRef = useRef(0)

  useEffect(() => {
    idxRef.current = 0
    setDisplayed('')
    setDone(false)
    const iv = setInterval(() => {
      idxRef.current++
      if (idxRef.current <= text.length) {
        setDisplayed(text.slice(0, idxRef.current))
        if (idxRef.current === text.length) {
          clearInterval(iv)
          setDone(true)
          onDone?.()
        }
      }
    }, speed)
    return () => clearInterval(iv)
  }, [text, speed]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <span className={className}>
      {displayed}
      {!done && <span className="opacity-60 animate-pulse">{cursor}</span>}
    </span>
  )
}
