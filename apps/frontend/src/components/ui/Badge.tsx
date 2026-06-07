type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'slate'

interface Props {
  tone?: Tone
  size?: 'xs' | 'sm'
  dot?: boolean
  children: React.ReactNode
}

const TONES: Record<Tone, { bg: string; fg: string; bd: string }> = {
  neutral: { bg: 'var(--bg-2)', fg: 'var(--fg-1)', bd: 'var(--bd)' },
  blue:    { bg: 'color-mix(in oklab, var(--ac) 10%, transparent)', fg: 'var(--ac)', bd: 'color-mix(in oklab, var(--ac) 25%, transparent)' },
  green:   { bg: 'color-mix(in oklab, var(--ok) 12%, transparent)', fg: 'var(--ok)', bd: 'color-mix(in oklab, var(--ok) 25%, transparent)' },
  amber:   { bg: 'color-mix(in oklab, var(--wn) 12%, transparent)', fg: 'var(--wn)', bd: 'color-mix(in oklab, var(--wn) 25%, transparent)' },
  red:     { bg: 'color-mix(in oklab, var(--er) 10%, transparent)', fg: 'var(--er)', bd: 'color-mix(in oklab, var(--er) 25%, transparent)' },
  purple:  { bg: 'color-mix(in oklab, #7c3aed 10%, transparent)',   fg: '#7c3aed',   bd: 'color-mix(in oklab, #7c3aed 25%, transparent)' },
  slate:   { bg: 'var(--bg-2)', fg: 'var(--fg-2)', bd: 'var(--bd)' },
}

export function Badge({ tone = 'neutral', size = 'sm', dot, children }: Props) {
  const t = TONES[tone]
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: size === 'xs' ? '1px 6px' : '2px 8px',
      fontSize: size === 'xs' ? 10.5 : 11,
      fontWeight: 600, letterSpacing: '.02em',
      background: t.bg, color: t.fg,
      border: `1px solid ${t.bd}`,
      borderRadius: 4, lineHeight: 1.5,
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap',
    }}>
      {dot && <span style={{ width: 5, height: 5, borderRadius: '50%', background: t.fg }} />}
      {children}
    </span>
  )
}

const STATUS_MAP: Record<string, { tone: Tone; label: string }> = {
  draft:       { tone: 'slate',  label: 'Draft' },
  submitted:   { tone: 'blue',   label: 'Submitted' },
  approved:    { tone: 'green',  label: 'Approved' },
  disapproved: { tone: 'red',    label: 'Disapproved' },
  graded:      { tone: 'purple', label: 'Graded' },
  active:      { tone: 'green',  label: 'Active' },
  inactive:    { tone: 'slate',  label: 'Inactive' },
  locked:      { tone: 'red',    label: 'Locked' },
  open:        { tone: 'green',  label: 'Open' },
  closed:      { tone: 'slate',  label: 'Closed' },
  pending:     { tone: 'amber',  label: 'Pending' },
}

export function StatusBadge({ status, size }: { status: string; size?: 'xs' | 'sm' }) {
  const s = STATUS_MAP[status.toLowerCase()] ?? { tone: 'neutral' as Tone, label: status }
  return <Badge tone={s.tone} size={size} dot>{s.label}</Badge>
}
