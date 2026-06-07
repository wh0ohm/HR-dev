import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Kind = 'primary' | 'secondary' | 'ghost' | 'success' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: Kind
  size?: Size
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  full?: boolean
}

const SIZES: Record<Size, { padding: string; fontSize: number; height: number }> = {
  sm: { padding: '4px 10px', fontSize: 12, height: 28 },
  md: { padding: '6px 12px', fontSize: 13, height: 32 },
  lg: { padding: '8px 16px', fontSize: 14, height: 38 },
}

const KINDS: Record<Kind, React.CSSProperties> = {
  primary:   { background: 'var(--ac)',  color: '#fff', border: '1px solid var(--ac)' },
  secondary: { background: 'var(--bg-0)', color: 'var(--fg-0)', border: '1px solid var(--bd-2)' },
  ghost:     { background: 'transparent', color: 'var(--fg-1)', border: '1px solid transparent' },
  success:   { background: 'var(--ok)',  color: '#fff', border: '1px solid var(--ok)' },
  danger:    { background: 'var(--bg-0)', color: 'var(--er)', border: '1px solid color-mix(in oklab, var(--er) 30%, var(--bd))' },
}

export function Button({ kind = 'secondary', size = 'md', leftIcon, rightIcon, full, children, disabled, style, ...rest }: Props) {
  const sz = SIZES[size]
  return (
    <button
      disabled={disabled}
      style={{
        ...sz, ...KINDS[kind],
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        borderRadius: 6, fontWeight: 500, cursor: disabled ? 'not-allowed' : 'pointer',
        whiteSpace: 'nowrap', opacity: disabled ? 0.5 : 1,
        width: full ? '100%' : 'auto',
        fontFamily: 'inherit',
        transition: 'background 120ms, border-color 120ms',
        ...style,
      }}
      {...rest}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </button>
  )
}
