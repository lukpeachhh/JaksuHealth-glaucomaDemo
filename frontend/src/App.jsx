import { useState, useRef, useMemo } from 'react'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import Navbar from './components/Navbar'
import OutreachRoundView from './components/OutreachRoundView'
import OphthalmologistReviewView from './components/OphthalmologistReviewView'
import ReportTemplate from './components/ReportTemplate/ReportTemplate'
import { INITIAL_OUTREACH_VISITS, EXTRA_CAMERA_VISITS } from './services/secondlookData'
import {
  DEFAULT_GLAUCOMA_THRESHOLD,
  screenEye,
  needsOverread,
} from './services/secondlookRules'
import './App.css'

const outcomeOf = (eye) => screenEye(eye.quality, eye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, eye.attempt)

function App() {
  const [activeView, setActiveView] = useState('outreach')
  const [visits, setVisits] = useState(INITIAL_OUTREACH_VISITS)
  const [selectedVisitId, setSelectedVisitId] = useState(INITIAL_OUTREACH_VISITS[0].visitId)
  const [isOnline, setIsOnline] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [lastSyncMessage, setLastSyncMessage] = useState('')
  const [extraIndex, setExtraIndex] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const reportRef = useRef(null)

  const selectedVisit = useMemo(
    () => visits.find((v) => v.visitId === selectedVisitId) || visits[0],
    [visits, selectedVisitId]
  )

  const pendingSyncCount = useMemo(
    () => visits.filter((v) => v.syncStatus !== 'synced').length,
    [visits]
  )

  // The review portal reads from the cloud, so a visit reaches it only after syncing.
  const syncedVisits = useMemo(() => visits.filter((v) => v.syncStatus === 'synced'), [visits])
  const waitingReview = useMemo(
    () => syncedVisits.filter((v) => !v.decision && needsOverread(outcomeOf(v.leftEye), outcomeOf(v.rightEye))),
    [syncedVisits]
  )

  const handleChangeView = (view) => {
    // Keep the selected visit and the exported report on a case the portal can show.
    if (view === 'review' && waitingReview.length > 0 && !waitingReview.some((v) => v.visitId === selectedVisitId)) {
      setSelectedVisitId(waitingReview[0].visitId)
    }
    setActiveView(view)
  }

  const handleToggleOnline = () => {
    setIsOnline((prev) => !prev)
    setLastSyncMessage('')
  }

  const performSync = () => {
    if (pendingSyncCount === 0 || isSyncing) return
    setIsSyncing(true)
    const syncedTotal = pendingSyncCount
    setTimeout(() => {
      setVisits((prev) => prev.map((v) => ({ ...v, syncStatus: 'synced' })))
      setIsSyncing(false)
      setLastSyncMessage(`Uploaded ${syncedTotal} queued results. Flagged cases are ready in the review portal.`)
    }, 700)
  }

  const handleSyncNow = () => {
    if (!isOnline) return
    performSync()
  }

  const handleGoOnlineAndSync = () => {
    setIsOnline(true)
    performSync()
  }

  const handleRetakeEye = (visitId, eyeKey) => {
    setVisits((prev) =>
      prev.map((v) => {
        if (v.visitId !== visitId) return v
        const currentEye = v[eyeKey]
        if (currentEye.retakeResult) {
          return {
            ...v,
            syncStatus: 'pending',
            [eyeKey]: { ...currentEye, ...currentEye.retakeResult },
          }
        }
        return {
          ...v,
          syncStatus: 'pending',
          [eyeKey]: {
            ...currentEye,
            attempt: currentEye.attempt + 1,
            note: 'Unreadable after 2nd attempt, sent for human review',
          },
        }
      })
    )
    setLastSyncMessage('Second photograph captured and re-screened locally.')
  }

  const handleCaptureNewVisit = () => {
    const template = EXTRA_CAMERA_VISITS[extraIndex % EXTRA_CAMERA_VISITS.length]
    const nextNum = 91 + extraIndex * 7
    const newId = `DEMO-${String(nextNum).padStart(3, '0')}`
    const now = new Date()
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

    const newVisit = {
      ...template,
      visitId: visits.some((v) => v.visitId === template.visitId) ? newId : template.visitId,
      capturedAt: timeStr,
      syncStatus: isOnline ? 'synced' : 'pending',
    }

    setVisits((prev) => [newVisit, ...prev])
    setSelectedVisitId(newVisit.visitId)
    setExtraIndex((i) => i + 1)
    setLastSyncMessage(`Screened ${newVisit.visitId} from the camera folder.`)
  }

  const handleRecordDecision = (visitId, decisionCode, notes) => {
    const now = new Date()
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
    setVisits((prev) =>
      prev.map((v) =>
        v.visitId === visitId
          ? { ...v, decision: decisionCode, decisionNotes: notes, reviewedAt: timeStr }
          : v
      )
    )
  }

  const handleUndoDecision = (visitId, previousDecision) => {
    setVisits((prev) =>
      prev.map((v) =>
        v.visitId === visitId
          ? { ...v, decision: previousDecision || null, reviewedAt: previousDecision ? v.reviewedAt : null }
          : v
      )
    )
  }

  const handleOpenInReview = (visitId) => {
    setSelectedVisitId(visitId)
    setActiveView('review')
  }

  const handleDownloadPDF = async () => {
    if (!selectedVisit || !reportRef.current || isExporting) return
    setIsExporting(true)
    try {
      const report = reportRef.current.querySelector('.report-container')
      await document.fonts.ready
      await Promise.all([...report.querySelectorAll('img')].map((img) => img.decode().catch(() => {})))
      const canvas = await html2canvas(report, { scale: 2, useCORS: true, windowWidth: 1200 })
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.98), 'JPEG', 0, 0, 210, 297)
      pdf.save(`JaksuHealth_SecondLook_${selectedVisit.visitId}.pdf`)
    } catch (err) {
      console.error('PDF export failed:', err)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="sl-app">
      <Navbar
        activeView={activeView}
        onChangeView={handleChangeView}
        isOnline={isOnline}
        onToggleOnline={handleToggleOnline}
        waitingReviewCount={waitingReview.length}
      />

      <main className="sl-main">
        {activeView === 'outreach' ? (
          <OutreachRoundView
            visits={visits}
            selectedVisit={selectedVisit}
            onSelectVisit={setSelectedVisitId}
            isOnline={isOnline}
            isSyncing={isSyncing}
            pendingSyncCount={pendingSyncCount}
            onSyncNow={handleSyncNow}
            onGoOnlineAndSync={handleGoOnlineAndSync}
            onRetakeEye={handleRetakeEye}
            onCaptureNewVisit={handleCaptureNewVisit}
            onOpenInReview={handleOpenInReview}
            onDownloadPDF={handleDownloadPDF}
            isExporting={isExporting}
            lastSyncMessage={lastSyncMessage}
          />
        ) : (
          <OphthalmologistReviewView
            visits={syncedVisits}
            selectedVisitId={selectedVisitId}
            onSelectVisit={setSelectedVisitId}
            onRecordDecision={handleRecordDecision}
            onUndoDecision={handleUndoDecision}
            onDownloadPDF={handleDownloadPDF}
            isExporting={isExporting}
          />
        )}
      </main>

      <div className="sl-report-offscreen" ref={reportRef} aria-hidden="true">
        <ReportTemplate visit={selectedVisit} />
      </div>
    </div>
  )
}

export default App
