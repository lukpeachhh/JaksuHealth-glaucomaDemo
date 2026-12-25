import { useState, useEffect, useCallback } from 'react'
import { Search, FileDown, CheckCircle2, Undo2 } from 'lucide-react'
import FundusViewer from './FundusViewer'
import {
  OUTCOME_META,
  DECISION_META,
  DEFAULT_GLAUCOMA_THRESHOLD,
  screenEye,
  needsOverread,
  isPlainShortcut,
  summarizeVisitFlags,
} from '../services/secondlookRules'

const DEFAULT_CONTRAST = 100

const hasVcdr = (eye) => eye.vcdr !== null && eye.vcdr !== undefined

function renderResult(eye, meta) {
  return (
    <div className="sl-result" key={eye.side}>
      <h2>AI result, {eye.label.toLowerCase()} ({eye.side})</h2>
      <span className={`sl-pill is-${meta.tone}`}>{meta.label}</span>
      {hasVcdr(eye) ? (
        <div className="sl-summary-vcdr">
          <span>Vertical cup-to-disc ratio</span>
          <strong className="is-tabular">{eye.vcdr.toFixed(2)}</strong>
        </div>
      ) : (
        <p className="sl-eye-reason">{eye.note}</p>
      )}
    </div>
  )
}

export default function OphthalmologistReviewView({
  visits,
  selectedVisitId,
  onSelectVisit,
  onRecordDecision,
  onUndoDecision,
  onDownloadPDF,
  isExporting,
}) {
  const [queueFilter, setQueueFilter] = useState('waiting')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState('single')
  const [eyeSelectionByVisit, setEyeSelectionByVisit] = useState({})
  const [showOverlay, setShowOverlay] = useState(true)
  const [zoomed, setZoomed] = useState(false)
  const [redFree, setRedFree] = useState(false)
  const [contrast, setContrast] = useState(DEFAULT_CONTRAST)
  const [noteDrafts, setNoteDrafts] = useState({})
  const [undoBanner, setUndoBanner] = useState(null)

  const reviewableVisits = visits.filter((v) => {
    const rOut = screenEye(v.rightEye.quality, v.rightEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, v.rightEye.attempt)
    const lOut = screenEye(v.leftEye.quality, v.leftEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, v.leftEye.attempt)
    return needsOverread(lOut, rOut) || Boolean(v.decision)
  })

  const waitingVisits = reviewableVisits.filter((v) => !v.decision)
  const reviewedVisits = reviewableVisits.filter((v) => Boolean(v.decision))
  const baseQueue = queueFilter === 'waiting' ? waitingVisits : reviewedVisits

  const displayedQueue = baseQueue.filter((v) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return v.visitId.toLowerCase().includes(q)
  })

  const activeVisit =
    reviewableVisits.find((v) => v.visitId === selectedVisitId) ||
    displayedQueue[0] ||
    reviewableVisits[0] ||
    null

  const handleSelectCase = useCallback(
    (visitId) => {
      // Every case opens on the unmodified photograph.
      setZoomed(false)
      setRedFree(false)
      setContrast(DEFAULT_CONTRAST)
      onSelectVisit(visitId)
    },
    [onSelectVisit]
  )

  const noteDraft = activeVisit
    ? noteDrafts[activeVisit.visitId] ?? activeVisit.decisionNotes ?? ''
    : ''

  const handleDecision = useCallback(
    (decisionCode) => {
      if (!activeVisit) return
      const prevDecision = activeVisit.decision
      const visitId = activeVisit.visitId
      onRecordDecision(visitId, decisionCode, noteDraft)
      setUndoBanner({
        visitId,
        decisionLabel: DECISION_META[decisionCode].label,
        previousDecision: prevDecision,
      })

      const remaining = waitingVisits.filter((v) => v.visitId !== visitId)
      if (queueFilter === 'waiting' && remaining.length > 0) {
        handleSelectCase(remaining[0].visitId)
      }
    },
    [activeVisit, noteDraft, onRecordDecision, waitingVisits, queueFilter, handleSelectCase]
  )

  // Fast hospital triage hotkeys: ArrowUp/Down to step cases, 1-3 decide, O outlines, Z zoom, R red-free
  useEffect(() => {
    if (!activeVisit) return
    const handleKeyDown = (event) => {
      if (!isPlainShortcut(event)) return
      if (event.target.tagName === 'TEXTAREA' || event.target.tagName === 'INPUT') return
      if (event.key === '1') handleDecision('CALL_TO_HOSPITAL')
      else if (event.key === '2') handleDecision('NO_REFERRAL_NEEDED')
      else if (event.key === '3') handleDecision('IMAGE_NOT_USABLE')
      else if (event.key === 'o' || event.key === 'O') setShowOverlay((v) => !v)
      else if (event.key === 'z' || event.key === 'Z') setZoomed((v) => !v)
      else if (event.key === 'r' || event.key === 'R') setRedFree((v) => !v)
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const idx = displayedQueue.findIndex((v) => v.visitId === activeVisit.visitId)
        if (idx === -1 || displayedQueue.length < 2) return
        event.preventDefault()
        const nextIdx =
          event.key === 'ArrowDown'
            ? (idx + 1) % displayedQueue.length
            : (idx - 1 + displayedQueue.length) % displayedQueue.length
        handleSelectCase(displayedQueue[nextIdx].visitId)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeVisit, handleDecision, displayedQueue, handleSelectCase])

  if (!activeVisit) {
    return (
      <div className="sl-empty-full">
        <h2>All flagged cases reviewed</h2>
        <p>No visits are waiting in the ophthalmologist review queue.</p>
      </div>
    )
  }

  const rightOutcome = screenEye(
    activeVisit.rightEye.quality,
    activeVisit.rightEye.glaucomaScore,
    DEFAULT_GLAUCOMA_THRESHOLD,
    activeVisit.rightEye.attempt
  )
  const leftOutcome = screenEye(
    activeVisit.leftEye.quality,
    activeVisit.leftEye.glaucomaScore,
    DEFAULT_GLAUCOMA_THRESHOLD,
    activeVisit.leftEye.attempt
  )

  const defaultEyeSide = rightOutcome !== 'NO_REFERRAL' ? 'rightEye' : 'leftEye'
  const activeEyeSide = eyeSelectionByVisit[activeVisit.visitId] || defaultEyeSide

  const currentEye = activeVisit[activeEyeSide]
  const currentOutcome = activeEyeSide === 'rightEye' ? rightOutcome : leftOutcome
  const currentMeta = OUTCOME_META[currentOutcome]
  const rightMeta = OUTCOME_META[rightOutcome]
  const leftMeta = OUTCOME_META[leftOutcome]

  const otherEye = activeEyeSide === 'rightEye' ? activeVisit.leftEye : activeVisit.rightEye
  const otherMeta = activeEyeSide === 'rightEye' ? leftMeta : rightMeta

  const handleUndo = () => {
    if (!undoBanner) return
    onUndoDecision(undoBanner.visitId, undoBanner.previousDecision)
    handleSelectCase(undoBanner.visitId)
    setUndoBanner(null)
  }

  return (
    <div className="sl-shell">
      {/* Left: Scalable review queue */}
      <aside className="sl-worklist" aria-label="Review queue">
        <div className="sl-worklist-top">
          <div className="sl-worklist-title">
            <h2>Waiting for review</h2>
            <span className="sl-dim-num">
              {reviewedVisits.length}/{reviewableVisits.length}
            </span>
          </div>

          <div className="sl-search">
            <Search size={13} className="sl-search-ic" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search visits by ID"
              placeholder="Search Visit ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="sl-filter-tabs" role="group" aria-label="Filter review queue">
            <button
              type="button"
              aria-pressed={queueFilter === 'waiting'}
              className={queueFilter === 'waiting' ? 'is-active' : ''}
              onClick={() => setQueueFilter('waiting')}
            >
              Waiting ({waitingVisits.length})
            </button>
            <button
              type="button"
              aria-pressed={queueFilter === 'reviewed'}
              className={queueFilter === 'reviewed' ? 'is-active' : ''}
              onClick={() => setQueueFilter('reviewed')}
            >
              Reviewed ({reviewedVisits.length})
            </button>
          </div>
        </div>

        <div className="sl-worklist-rows" role="group" aria-label="Cases">
          {displayedQueue.length === 0 ? (
            <p className="sl-list-empty">
              {queueFilter === 'waiting' ? 'No cases waiting.' : 'No decisions recorded yet.'}
            </p>
          ) : (
            displayedQueue.map((visit) => {
              const rOut = screenEye(visit.rightEye.quality, visit.rightEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, visit.rightEye.attempt)
              const lOut = screenEye(visit.leftEye.quality, visit.leftEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, visit.leftEye.attempt)
              const flagsText = summarizeVisitFlags(rOut, lOut)
              const isSelected = visit.visitId === activeVisit.visitId
              const tone =
                rOut === 'GLAUCOMA_SUSPECT' || lOut === 'GLAUCOMA_SUSPECT'
                  ? 'danger'
                  : rOut === 'MEDIA_OPACITY_SUSPECT' || lOut === 'MEDIA_OPACITY_SUSPECT'
                  ? 'warning'
                  : 'review'

              return (
                <button
                  key={visit.visitId}
                  type="button"
                  className={`sl-row ${isSelected ? 'is-selected' : ''}`}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => handleSelectCase(visit.visitId)}
                >
                  <div className="sl-row-top">
                    <strong>{visit.visitId}</strong>
                    <span className="sl-row-meta">Age {visit.age}</span>
                  </div>
                  <div className="sl-row-flag">
                    <span className={`sl-dot is-${tone}`} aria-hidden="true" />
                    <span>{flagsText}</span>
                  </div>
                  {visit.decision && (
                    <div className="sl-row-decision">
                      {DECISION_META[visit.decision].label}
                    </div>
                  )}
                </button>
              )
            })
          )}
        </div>
      </aside>

      {/* Right: Unified Dark Reading Workspace */}
      <section className="sl-workspace-main" aria-label="Case inspection and decision">
        <div className="sl-visit-head">
          <div>
            <h1>
              {activeVisit.visitId},{' '}
              {viewMode === 'compare' ? 'both eyes' : currentEye.label.toLowerCase()}
              <span className="sl-age-label">Age {activeVisit.age}</span>
            </h1>
            <p className="sl-visit-sub">
              {activeVisit.site} · Demo data · Captured {activeVisit.capturedAt}
            </p>
          </div>

          <div className="sl-seg" role="group" aria-label="Eye selection">
            <button
              type="button"
              className={viewMode === 'single' && activeEyeSide === 'rightEye' ? 'is-active' : ''}
              aria-pressed={viewMode === 'single' && activeEyeSide === 'rightEye'}
              onClick={() => {
                setViewMode('single')
                setEyeSelectionByVisit((prev) => ({ ...prev, [activeVisit.visitId]: 'rightEye' }))
              }}
            >
              <span className={`sl-dot is-${rightMeta.tone}`} aria-hidden="true" />
              <span>Right (OD)</span>
            </button>
            <button
              type="button"
              className={viewMode === 'single' && activeEyeSide === 'leftEye' ? 'is-active' : ''}
              aria-pressed={viewMode === 'single' && activeEyeSide === 'leftEye'}
              onClick={() => {
                setViewMode('single')
                setEyeSelectionByVisit((prev) => ({ ...prev, [activeVisit.visitId]: 'leftEye' }))
              }}
            >
              <span className={`sl-dot is-${leftMeta.tone}`} aria-hidden="true" />
              <span>Left (OS)</span>
            </button>
            <button
              type="button"
              className={viewMode === 'compare' ? 'is-active' : ''}
              aria-pressed={viewMode === 'compare'}
              onClick={() => {
                setZoomed(false)
                setViewMode('compare')
              }}
            >
              Compare Both
            </button>
          </div>
        </div>

        {/* Image + Decision Side by Side */}
        <div className="sl-review-split">
          <div className="sl-review-viewer">
            {viewMode === 'compare' ? (
              <div className="sl-compare-grid">
                <FundusViewer
                  eye={activeVisit.rightEye}
                  showOverlay={showOverlay}
                  redFree={redFree}
                  contrast={contrast}
                  onClick={() => {
                    setEyeSelectionByVisit((prev) => ({ ...prev, [activeVisit.visitId]: 'rightEye' }))
                    setViewMode('single')
                  }}
                />
                <FundusViewer
                  eye={activeVisit.leftEye}
                  showOverlay={showOverlay}
                  redFree={redFree}
                  contrast={contrast}
                  onClick={() => {
                    setEyeSelectionByVisit((prev) => ({ ...prev, [activeVisit.visitId]: 'leftEye' }))
                    setViewMode('single')
                  }}
                />
              </div>
            ) : (
              <FundusViewer
                eye={currentEye}
                showOverlay={showOverlay}
                zoomed={zoomed}
                redFree={redFree}
                contrast={contrast}
              />
            )}

            <div className="sl-viewer-bar">
              <div className="sl-viewer-tools">
                <button
                  type="button"
                  className={`sl-tool-btn ${showOverlay ? 'is-active' : ''}`}
                  aria-pressed={showOverlay}
                  aria-keyshortcuts="o"
                  onClick={() => setShowOverlay((v) => !v)}
                >
                  Outlines <kbd aria-hidden="true">O</kbd>
                </button>
                {viewMode === 'single' && (
                  <button
                    type="button"
                    className={`sl-tool-btn ${zoomed ? 'is-active' : ''}`}
                    aria-pressed={zoomed}
                    aria-keyshortcuts="z"
                    onClick={() => setZoomed((v) => !v)}
                  >
                    Zoom disc <kbd aria-hidden="true">Z</kbd>
                  </button>
                )}
                <button
                  type="button"
                  className={`sl-tool-btn ${redFree ? 'is-active' : ''}`}
                  aria-pressed={redFree}
                  aria-keyshortcuts="r"
                  onClick={() => setRedFree((v) => !v)}
                >
                  Red-free <kbd aria-hidden="true">R</kbd>
                </button>
                <label className="sl-slider">
                  <span>Contrast</span>
                  <input
                    type="range"
                    min="75"
                    max="145"
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                  />
                  <output className="is-tabular">{contrast}%</output>
                </label>
                <button
                  type="button"
                  className="sl-tool-btn"
                  aria-label="Reset contrast"
                  disabled={contrast === DEFAULT_CONTRAST}
                  onClick={() => setContrast(DEFAULT_CONTRAST)}
                >
                  Reset
                </button>
              </div>

              <div className="sl-legend-row">
                <span><i className="sl-swatch is-disc" />White: disc outline</span>
                <span><i className="sl-swatch is-cup" />Blue dashes: cup outline</span>
              </div>
            </div>
          </div>

          {/* Decision Column */}
          <div className="sl-review-decision">
            <div className="sl-summary-card">
              {viewMode === 'compare' ? (
                <>
                  {renderResult(activeVisit.rightEye, rightMeta)}
                  {renderResult(activeVisit.leftEye, leftMeta)}
                </>
              ) : (
                <>
                  {renderResult(currentEye, currentMeta)}
                  <div className="sl-other-eye">
                    <span>{otherEye.label} ({otherEye.side})</span>
                    <strong className="is-tabular">
                      {otherMeta.shortLabel}
                      {hasVcdr(otherEye) && `, ${otherEye.vcdr.toFixed(2)}`}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div className="sl-decision-stack" role="group" aria-label="Doctor decision">
              <button
                type="button"
                className={`sl-decide-btn is-primary ${activeVisit.decision === 'CALL_TO_HOSPITAL' ? 'is-chosen' : ''}`}
                aria-pressed={activeVisit.decision === 'CALL_TO_HOSPITAL'}
                aria-keyshortcuts="1"
                onClick={() => handleDecision('CALL_TO_HOSPITAL')}
              >
                <span>Call patient to hospital</span>
                <kbd aria-hidden="true">1</kbd>
              </button>

              <button
                type="button"
                className={`sl-decide-btn is-secondary ${activeVisit.decision === 'NO_REFERRAL_NEEDED' ? 'is-chosen' : ''}`}
                aria-pressed={activeVisit.decision === 'NO_REFERRAL_NEEDED'}
                aria-keyshortcuts="2"
                onClick={() => handleDecision('NO_REFERRAL_NEEDED')}
              >
                <span>No referral needed</span>
                <kbd aria-hidden="true">2</kbd>
              </button>

              <button
                type="button"
                className={`sl-decide-btn is-secondary ${activeVisit.decision === 'IMAGE_NOT_USABLE' ? 'is-chosen' : ''}`}
                aria-pressed={activeVisit.decision === 'IMAGE_NOT_USABLE'}
                aria-keyshortcuts="3"
                onClick={() => handleDecision('IMAGE_NOT_USABLE')}
              >
                <span>Image not usable</span>
                <kbd aria-hidden="true">3</kbd>
              </button>
            </div>

            {activeVisit.decision && (
              <div className="sl-saved-box" role="status">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>
                  Saved: <strong>{DECISION_META[activeVisit.decision].label}</strong> ({activeVisit.reviewedAt})
                </span>
              </div>
            )}

            <div className="sl-note-box">
              <label htmlFor="specialist-note">Clinical note (optional)</label>
              <textarea
                id="specialist-note"
                rows={3}
                placeholder="Add remarks for patient record..."
                value={noteDraft}
                onChange={(e) =>
                  setNoteDrafts((prev) => ({
                    ...prev,
                    [activeVisit.visitId]: e.target.value,
                  }))
                }
              />
            </div>

            <button
              type="button"
              className="sl-btn sl-btn-secondary sl-btn-full"
              onClick={onDownloadPDF}
              disabled={isExporting}
            >
              <FileDown size={14} aria-hidden="true" />
              <span>{isExporting ? 'Exporting PDF...' : 'Download Case Report (PDF)'}</span>
            </button>

            <p className="sl-disclaimer">
              Only the ophthalmologist makes a clinical diagnosis or referral decision.
            </p>
          </div>
        </div>
        <p className="sl-mock-note">
          Concept mockup: real fundus photographs with invented values and outlines. Not output from a working system.
        </p>
        {undoBanner && (
          <div className="sl-undo-bar" role="status">
            <span>
              Saved <strong>{undoBanner.decisionLabel}</strong> for {undoBanner.visitId}
            </span>
            <button type="button" className="sl-undo-btn" onClick={handleUndo}>
              <Undo2 size={12} aria-hidden="true" />
              <span>Undo</span>
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
