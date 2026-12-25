/**
 * FundusViewer — Clean 3:2 dark optical viewport with accurate optic disc & cup outlines,
 * Red-Free filter, disc-centered zoom, and contrast adjustment.
 */
export default function FundusViewer({
  eye,
  showOverlay = true,
  zoomed = false,
  redFree = false,
  contrast = 100,
  onClick,
}) {
  if (!eye) {
    return (
      <div className="sl-viewport">
        <div className="sl-viewport-empty">No image</div>
      </div>
    )
  }

  const overlay = eye.overlay
  const originX = overlay ? `${overlay.discCx}%` : '50%'
  const originY = overlay ? `${overlay.discCy}%` : '50%'

  const stageStyle = {
    transformOrigin: `${originX} ${originY}`,
    transform: zoomed ? 'scale(2.5)' : 'scale(1)',
  }

  const filters = []
  if (eye.hazeEffect) filters.push('blur(2.4px) sepia(0.2)')
  if (eye.blurEffect) filters.push('blur(4px)')

  const bFactor = eye.hazeEffect ? 1.1 : eye.blurEffect ? 0.85 : 1
  const cFactor = (contrast / 100) * (eye.hazeEffect ? 0.72 : eye.blurEffect ? 0.78 : 1)

  if (redFree) {
    filters.push(`grayscale(1) contrast(${(cFactor * 1.42).toFixed(2)}) brightness(${(bFactor * 0.98).toFixed(2)})`)
  } else {
    filters.push(`brightness(${bFactor.toFixed(2)}) contrast(${cFactor.toFixed(2)})`)
  }

  return (
    <div
      className={`sl-viewport ${onClick ? 'is-clickable' : ''}`}
      onClick={onClick}
    >
      <div className="sl-viewport-stage" style={stageStyle}>
        <img
          src={eye.image}
          alt={`${eye.label} (${eye.side}) fundus photograph`}
          className="sl-viewport-img"
          style={{ filter: filters.join(' ') }}
          draggable="false"
        />

        {eye.hazeEffect && <div className="sl-haze-veil" aria-hidden="true" />}

        {showOverlay && overlay && (
          <svg
            className="sl-viewport-svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            role="img"
            aria-label="Optic disc and cup outlines"
          >
            <ellipse
              cx={overlay.discCx}
              cy={overlay.discCy}
              rx={overlay.discRx}
              ry={overlay.discRy}
              fill="none"
              stroke="#ffffff"
              strokeWidth={zoomed ? 0.9 : 2}
              vectorEffect="non-scaling-stroke"
            />
            <ellipse
              cx={overlay.cupCx}
              cy={overlay.cupCy}
              rx={overlay.cupRx}
              ry={overlay.cupRy}
              fill="none"
              stroke="#60a5fa"
              strokeWidth={zoomed ? 0.9 : 2}
              strokeDasharray={zoomed ? '1.8 1.4' : '4 3'}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
      </div>

      <span className="sl-eye-tag">{eye.side}</span>
    </div>
  )
}
