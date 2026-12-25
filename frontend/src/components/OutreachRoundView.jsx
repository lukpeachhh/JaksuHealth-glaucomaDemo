import { useState, useRef } from 'react'
import { Search, Upload, FileDown, ArrowRight, RotateCcw } from 'lucide-react'
import FundusViewer from './FundusViewer'
import {
  OUTCOME_META,
  DECISION_META,
  DEFAULT_GLAUCOMA_THRESHOLD,
  screenEye,
  getVisitNextStep,
  summarizeVisitFlags,
} from '../services/secondlookRules'

export default function OutreachRoundView({
  visits,
  selectedVisit,
  onSelectVisit,
  isOnline,
  isSyncing,
  pendingSyncCount,
  onSyncNow,
  onGoOnlineAndSync,
  onRetakeEye,
  onCaptureNewVisit,
  onUploadCustomImage,
  onOpenInReview,
  onDownloadPDF,
  isExporting,
  lastSyncMessage,
}) {
  const [showOverlay, setShowOverlay] = useState(true)
  const [isScreeningNew, setIsScreeningNew] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [listFilter, setListFilter] = useState('all')
  const fileInputRef = useRef(null)

  if (!selectedVisit) return null

  const rightOutcome = screenEye(
    selectedVisit.rightEye.quality,
    selectedVisit.rightEye.glaucomaScore,
    DEFAULT_GLAUCOMA_THRESHOLD,
    selectedVisit.rightEye.attempt
  )
  const leftOutcome = screenEye(
    selectedVisit.leftEye.quality,
    selectedVisit.leftEye.glaucomaScore,
    DEFAULT_GLAUCOMA_THRESHOLD,
    selectedVisit.leftEye.attempt
  )

  const rightMeta = OUTCOME_META[rightOutcome]
  const leftMeta = OUTCOME_META[leftOutcome]
  const nextStep = getVisitNextStep(rightOutcome, leftOutcome)

  // Compute filter counts for busy hospital worklist
  const counts = visits.reduce(
    (acc, v) => {
      const r = screenEye(v.rightEye.quality, v.rightEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, v.rightEye.attempt)
      const l = screenEye(v.leftEye.quality, v.leftEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, v.leftEye.attempt)
      acc.all += 1
      if (r === 'RETAKE' || l === 'RETAKE') acc.retake += 1
      if ((r !== 'NO_REFERRAL' && r !== 'RETAKE') || (l !== 'NO_REFERRAL' && l !== 'RETAKE')) acc.flagged += 1
      return acc
    },
    { all: 0, flagged: 0, retake: 0 }
  )

  const filteredVisits = visits.filter((visit) => {
    const q = searchQuery.trim().toLowerCase()
    const matchesSearch =
      !q ||
      visit.visitId.toLowerCase().includes(q) ||
      visit.studyCode.toLowerCase().includes(q)
    if (!matchesSearch) return false

    const rOut = screenEye(visit.rightEye.quality, visit.rightEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, visit.rightEye.attempt)
    const lOut = screenEye(visit.leftEye.quality, visit.leftEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, visit.leftEye.attempt)

    if (listFilter === 'retake') return rOut === 'RETAKE' || lOut === 'RETAKE'
    if (listFilter === 'flagged') {
      return (
        (rOut !== 'NO_REFERRAL' && rOut !== 'RETAKE') ||
        (lOut !== 'NO_REFERRAL' && lOut !== 'RETAKE')
      )
    }
    return true
  })

  const handleScreenNext = () => {
    if (isScreeningNew) return
    setIsScreeningNew(true)
    setTimeout(() => {
      onCaptureNewVisit()
      setIsScreeningNew(false)
    }, 650)
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setIsScreeningNew(true)
      setTimeout(() => {
        onUploadCustomImage(reader.result, file.name)
        setIsScreeningNew(false)
      }, 650)
    }
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  const renderEyePanel = (eye, meta, outcomeCode, eyeKey) => {
    const hasVcdr = eye.vcdr !== null && eye.vcdr !== undefined
    const vcdrPct = hasVcdr ? Math.min(100, Math.max(0, eye.vcdr * 100)) : 0

    return (
      <article className="sl-eye-panel" aria-labelledby={`eye-${eye.side}`}>
        <div className="sl-eye-panel-head">
          <h2 id={`eye-${eye.side}`}>
            {eye.label} <span>({eye.side})</span>
          </h2>
          <span className={`sl-pill is-${meta.tone}`}>{meta.label}</span>
        </div>

        <FundusViewer eye={eye} showOverlay={showOverlay} />

        <div className="sl-eye-panel-body">
          {hasVcdr ? (
            <div className="sl-vcdr-block">
              <div className="sl-vcdr-row">
                <span>Vertical cup-to-disc ratio</span>
                <strong className="is-tabular">{eye.vcdr.toFixed(2)}</strong>
              </div>
              <div className="sl-meter" aria-hidden="true">
                <div className={`sl-meter-fill is-${meta.tone}`} style={{ width: `${vcdrPct}%` }} />
                <span className="sl-meter-cut" style={{ left: `${DEFAULT_GLAUCOMA_THRESHOLD * 100}%` }} />
              </div>
              <div className="sl-meter-ticks">
                <span>0.00</span>
                <span>Threshold {DEFAULT_GLAUCOMA_THRESHOLD.toFixed(2)}</span>
                <span>1.00</span>
              </div>
            </div>
          ) : (
            <p className="sl-eye-reason">{eye.note}</p>
          )}

          {outcomeCode === 'RETAKE' && (
            <button
              type="button"
              className="sl-btn sl-btn-warning sl-btn-full"
              onClick={() => onRetakeEye(selectedVisit.visitId, eyeKey)}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Retake {eye.label} (Attempt 2)</span>
            </button>
          )}
        </div>
      </article>
    )
  }

  return (
    <div className="sl-shell">
      {/* Left: Scalable Hospital Worklist (Built for 200+ daily visits) */}
      <aside className="sl-worklist" aria-label="Patient worklist">
        <div className="sl-worklist-top">
          <div className="sl-worklist-title">
            <h2>Patients</h2>
            <span className="sl-dim-num">{visits.length}</span>
          </div>

          <div className="sl-capture-row">
            <button
              type="button"
              className="sl-btn sl-btn-primary sl-btn-full"
              onClick={handleScreenNext}
              disabled={isScreeningNew}
            >
              {isScreeningNew ? 'Screening...' : '+ Capture next'}
            </button>
            <button
              type="button"
              className="sl-btn sl-btn-secondary sl-btn-icon"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScreeningNew}
              title="Upload fundus image from computer"
              aria-label="Upload fundus image"
            >
              <Upload size={14} aria-hidden="true" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sl-hidden-input"
              onChange={handleFileChange}
            />
          </div>

          <div className="sl-search">
            <Search size={13} className="sl-search-ic" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search Visit ID or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="sl-filter-tabs" role="group" aria-label="Filter patients">
            <button
              type="button"
              className={listFilter === 'all' ? 'is-active' : ''}
              onClick={() => setListFilter('all')}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              className={listFilter === 'flagged' ? 'is-active' : ''}
              onClick={() => setListFilter('flagged')}
            >
              Flagged ({counts.flagged})
            </button>
            <button
              type="button"
              className={listFilter === 'retake' ? 'is-active' : ''}
              onClick={() => setListFilter('retake')}
            >
              Retake ({counts.retake})
            </button>
          </div>
        </div>

        <div className="sl-worklist-rows" role="list">
          {filteredVisits.length === 0 ? (
            <p className="sl-list-empty">No matching patients.</p>
          ) : (
            filteredVisits.map((visit) => {
              const rOut = screenEye(visit.rightEye.quality, visit.rightEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, visit.rightEye.attempt)
              const lOut = screenEye(visit.leftEye.quality, visit.leftEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, visit.leftEye.attempt)
              const isSelected = visit.visitId === selectedVisit.visitId
              const needsRetake = rOut === 'RETAKE' || lOut === 'RETAKE'
              const flags = needsRetake ? 'Retake needed' : summarizeVisitFlags(rOut, lOut)
              const tone = needsRetake
                ? 'warning'
                : rOut === 'GLAUCOMA_SUSPECT' || lOut === 'GLAUCOMA_SUSPECT'
                ? 'danger'
                : rOut === 'MEDIA_OPACITY_SUSPECT' || lOut === 'MEDIA_OPACITY_SUSPECT'
                ? 'warning'
                : rOut === 'HUMAN_REVIEW' || lOut === 'HUMAN_REVIEW'
                ? 'review'
                : 'safe'

              return (
                <button
                  key={visit.visitId}
                  type="button"
                  role="listitem"
                  className={`sl-row ${isSelected ? 'is-selected' : ''}`}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => onSelectVisit(visit.visitId)}
                >
                  <div className="sl-row-top">
                    <strong>{visit.visitId}</strong>
                    <span className="sl-row-meta">Age {visit.age} · {visit.capturedAt}</span>
                  </div>
                  <div className="sl-row-bottom">
                    <span className="sl-row-flag">
                      <span className={`sl-dot is-${tone}`} aria-hidden="true" />
                      <span>{flags === 'Routine' ? 'No referral' : flags}</span>
                    </span>
                    <span className="sl-row-sync">
                      {visit.syncStatus === 'synced' ? 'Synced' : 'Local'}
                    </span>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Bottom Offline Sync Queue */}
        <div className="sl-sync-footer">
          <div className="sl-sync-info">
            {pendingSyncCount > 0 ? (
              <span>
                {isOnline ? 'Online' : 'Offline'}: <strong>{pendingSyncCount}</strong> waiting to sync
              </span>
            ) : (
              <span className="is-safe-ink">All results synced</span>
            )}
          </div>
          {pendingSyncCount > 0 && (
            <button
              type="button"
              className="sl-btn sl-btn-secondary sl-btn-full"
              onClick={isOnline ? onSyncNow : onGoOnlineAndSync}
              disabled={isSyncing}
            >
              {isSyncing ? 'Syncing...' : isOnline ? 'Sync now' : 'Connect & sync'}
            </button>
          )}
        </div>
      </aside>

      {/* Right: Unified Visit View (Photo + Result Together, Zero Confusion) */}
      <section className="sl-workspace-main" aria-label="Selected patient screening">
        <div className="sl-visit-head">
          <div>
            <h1>
              Visit {selectedVisit.visitId}
              <span className="sl-age-label">Age {selectedVisit.age}</span>
            </h1>
            <p className="sl-visit-sub">
              {selectedVisit.site} · Study {selectedVisit.studyCode} · Captured {selectedVisit.capturedAt} ({(selectedVisit.inferenceMs / 1000).toFixed(1)} s)
            </p>
          </div>

          <div className="sl-head-actions">
            <button
              type="button"
              className={`sl-btn sl-btn-secondary sl-btn-sm ${showOverlay ? 'is-toggled' : ''}`}
              onClick={() => setShowOverlay((v) => !v)}
            >
              {showOverlay ? 'Outlines: On' : 'Outlines: Off'}
            </button>
            <button
              type="button"
              className="sl-btn sl-btn-secondary sl-btn-sm"
              onClick={onDownloadPDF}
              disabled={isExporting}
            >
              <FileDown size={13} aria-hidden="true" />
              <span>{isExporting ? 'Exporting...' : 'PDF'}</span>
            </button>
          </div>
        </div>

        {(isScreeningNew || lastSyncMessage) && (
          <div className="sl-notice" role="status">
            {isScreeningNew
              ? 'Checking image quality and measuring optic disc & cup locally...'
              : lastSyncMessage}
          </div>
        )}

        {/* Clear Action Strip */}
        <div className={`sl-next-bar is-${nextStep.tone}`} role="status">
          <div className="sl-next-copy">
            <strong>Next step:</strong> {nextStep.text}
            {selectedVisit.decision && (
              <span className="sl-doctor-done">
                Doctor decision: <strong>{DECISION_META[selectedVisit.decision].label}</strong>
              </span>
            )}
          </div>
          {nextStep.tone === 'review' && (
            <button
              type="button"
              className="sl-btn sl-btn-primary sl-btn-sm"
              onClick={() => onOpenInReview(selectedVisit.visitId)}
            >
              <span>Open in Review</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Two Self-Contained Eye Panels (Photo + VCDR + Status Together) */}
        <div className="sl-eyes-grid">
          {renderEyePanel(selectedVisit.rightEye, rightMeta, rightOutcome, 'rightEye')}
          {renderEyePanel(selectedVisit.leftEye, leftMeta, leftOutcome, 'leftEye')}
        </div>

        <div className="sl-legend-row">
          <span><i className="sl-swatch is-disc" />White: optic disc outline</span>
          <span><i className="sl-swatch is-cup" />Blue dashes: optic cup outline</span>
        </div>
      </section>
    </div>
  )
}
