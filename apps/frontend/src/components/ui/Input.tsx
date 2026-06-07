import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, ReactNode } from 'react'

const inputBase: React.CSSProperties = {
  width: '100%', padding: '7px 10px', height: 32,
  background: 'var(--bg-0)', color: 'var(--fg-0)',
  border: '1px solid var(--bd-2)', borderRadius: 5,
  font: '400 13px/1 var(--font-sans)',
  outline: 'none', fontFamily: 'inherit',
}

export function Input({ style, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input style={{ ...inputBase, ...style }} {...props} />
}

export function Textarea({ style, rows = 3, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      style={{ ...inputBase, height: 'auto', padding: '8px 10px', resize: 'vertical', lineHeight: 1.5, ...style }}
      {...props}
    />
  )
}

interface SelectOption { value: string; label: string }
interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[]
  placeholder?: string
}

export function Select({ options, placeholder, style, ...props }: SelectProps) {
  return (
    <select
      style={{
        ...inputBase,
        appearance: 'none',
        backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2'><path d='M6 9l6 6 6-6'/></svg>")`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 8px center',
        paddingRight: 26,
        ...style,
      }}
      {...props}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

interface FieldProps {
  label?: string
  hint?: string
  error?: string
  required?: boolean
  children: ReactNode
  span?: number
}

export function Field({ label, hint, error, required, children, span }: FieldProps) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 5, ...(span ? { gridColumn: `span ${span}` } : {}) }}>
      {label && (
        <span style={{ font: '500 11.5px/1 var(--font-sans)', color: 'var(--fg-1)', display: 'flex', alignItems: 'center', gap: 4 }}>
          {label}{required && <span style={{ color: 'var(--er)' }}>*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span style={{ font: '400 11px/1.3 var(--font-sans)', color: 'var(--fg-3)' }}>{hint}</span>}
      {error && <span style={{ font: '400 11px/1.3 var(--font-sans)', color: 'var(--er)' }}>{error}</span>}
    </label>
  )
}
