interface Props {
  name: string
  size?: number
}

export function Avatar({ name, size = 24 }: Props) {
  const initials = name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase()
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0)
  const hue = hash % 360
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: `oklch(0.88 0.04 ${hue})`,
      color: `oklch(0.32 0.08 ${hue})`,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      font: `600 ${Math.round(size * 0.4)}px/1 var(--font-sans)`,
      flexShrink: 0,
    }}>
      {initials}
    </div>
  )
}
