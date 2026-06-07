interface Props {
  size?: number
  fullPage?: boolean
}

export function LoadingSpinner({ size = 32, fullPage }: Props) {
  const spinner = (
    <div style={{
      width: size, height: size,
      border: `${Math.max(2, size / 10)}px solid var(--bd-2)`,
      borderTopColor: 'var(--ac)',
      borderRadius: '50%',
      animation: 'spin 0.7s linear infinite',
    }} />
  )

  if (fullPage) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        {spinner}
      </div>
    )
  }

  return spinner
}

export function SkeletonLoader({ height = 16, width = '100%', rounded }: { height?: number; width?: number | string; rounded?: boolean }) {
  return (
    <div style={{
      height, width,
      background: 'var(--bg-2)',
      borderRadius: rounded ? 9999 : 4,
      animation: 'pulse 1.5s ease-in-out infinite',
    }} />
  )
}
