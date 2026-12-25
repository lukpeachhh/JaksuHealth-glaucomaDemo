import { useState, useRef, useMemo } from 'react'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import Navbar from './components/Navbar'
import OutreachRoundView from './components/OutreachRoundView'
import OphthalmologistReviewView from './components/OphthalmologistReviewView'
import ReportTemplate from './components/ReportTemplate/ReportTemplate'
import { INITIAL_OUTREACH_VISITS, BASE_OFFLINE_QUEUE_COUNT } from './services/secondlookData'
import {
  DEFAULT_GLAUCOMA_THRESHOLD,
  screenEye,
  needsOverread,
} from './services/secondlookRules'
import './App.css'

const EXTRA_CAMERA_VISITS = [
  {
    visitId: 'DEMO-061',
    studyCode: 'MFU-CR-2026-061',
    age: 66,
    site: 'Mae Chan Outreach Van #2',
    capturedAt: '11:18',
    syncStatus: 'pending',
    inferenceMs: 1580,
    rightEye: {
      side: 'OD',
      label: 'Right eye',
      image: '/samples/HH43038_0100_R.png',
      quality: 'gradable',
      glaucomaScore: 0.77,
      vcdr: 0.69,
      attempt: 1,
      note: 'Elevated vertical cup-to-disc ratio (0.69)',
      overlay: { discCx: 36.0, discCy: 48.0, discRx: 4.8, discRy: 7.4, cupCx: 36.3, cupCy: 48.1, cupRx: 3.3, cupRy: 5.1 },
    },
    leftEye: {
      side: 'OS',
      label: 'Left eye',
      image: '/samples/HH60751_0200_L.png',
      quality: 'gradable',
      glaucomaScore: 0.19,
      vcdr: 0.37,
      attempt: 1,
      note: 'Within normal screening range',
      overlay: { discCx: 64.8, discCy: 49.0, discRx: 4.7, discRy: 7.3, cupCx: 64.5, cupCy: 49.0, cupRx: 1.7, cupRy: 2.7 },
    },
    decision: null,
    decisionNotes: '',
    reviewedAt: null,
  },
  {
    visitId: 'DEMO-068',
    studyCode: 'MFU-CR-2026-068',
    age: 59,
    site: 'Mae Chan Outreach Van #2',
    capturedAt: '11:27',
    syncStatus: 'pending',
    inferenceMs: 1470,
    rightEye: {
      side: 'OD',
      label: 'Right eye',
      image: '/samples/HH41169_0400_R.png',
      quality: 'gradable',
      glaucomaScore: 0.16,
      vcdr: 0.33,
      attempt: 1,
      note: 'Within normal screening range',
      overlay: { discCx: 37.5, discCy: 47.0, discRx: 5.1, discRy: 7.8, cupCx: 37.5, cupCy: 47.0, cupRx: 1.7, cupRy: 2.6 },
    },
    leftEye: {
      side: 'OS',
      label: 'Left eye',
      image: '/samples/HH47166_0200_L.png',
      quality: 'media_opacity',
      glaucomaScore: null,
      vcdr: null,
      attempt: 1,
      hazeEffect: true,
      note: 'Haze from inside the eye (possible cataract or corneal opacity)',
      overlay: null,
    },
    decision: null,
    decisionNotes: '',
    reviewedAt: null,
  },
]

function App() {
  const [activeView, setActiveView] = useState('outreach')
  const [visits, setVisits] = useState(INITIAL_OUTREACH_VISITS)
  const [selectedVisitId, setSelectedVisitId] = useState(INITIAL_OUTREACH_VISITS[0].visitId)
  const [isOnline, setIsOnline] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [historicalOfflineCount, setHistoricalOfflineCount] = useState(BASE_OFFLINE_QUEUE_COUNT)
  const [lastSyncMessage, setLastSyncMessage] = useState('')
  const [extraIndex, setExtraIndex] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const reportRef = useRef(null)

  const selectedVisit = useMemo(
    () => visits.find((v) => v.visitId === selectedVisitId) || visits[0],
    [visits, selectedVisitId]
  )

  const sessionPendingCount = useMemo(
    () => visits.filter((v) => v.syncStatus !== 'synced').length,
    [visits]
  )
  const totalPendingSyncCount = historicalOfflineCount + sessionPendingCount

  const waitingReviewCount = useMemo(() => {
    return visits.filter((v) => {
      if (v.decision) return false
      const rOut = screenEye(v.rightEye.quality, v.rightEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, v.rightEye.attempt)
      const lOut = screenEye(v.leftEye.quality, v.leftEye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, v.leftEye.attempt)
      return needsOverread(lOut, rOut)
    }).length
  }, [visits])

  const handleToggleOnline = () => {
    setIsOnline((prev) => !prev)
    setLastSyncMessage('')
  }

  const performSync = () => {
    if (totalPendingSyncCount === 0 || isSyncing) return
    setIsSyncing(true)
    const syncedTotal = totalPendingSyncCount
    setTimeout(() => {
      setVisits((prev) => prev.map((v) => ({ ...v, syncStatus: 'synced' })))
      setHistoricalOfflineCount(0)
      setIsSyncing(false)
      setLastSyncMessage(`Uploaded ${syncedTotal} queued results. Flagged cases are ready in Doctor Review.`)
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
            note: 'Unreadable after 2nd attempt — sent for doctor review',
          },
        }
      })
    )
    setLastSyncMessage('Second photograph captured and re-screened locally.')
  }

  const handleCaptureNewVisit = () => {
    const template = EXTRA_CAMERA_VISITS[extraIndex % EXTRA_CAMERA_VISITS.length]
    const nextNum = 61 + extraIndex * 7
    const newId = `DEMO-${String(nextNum).padStart(3, '0')}`
    const now = new Date()
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

    const newVisit = {
      ...template,
      visitId: visits.some((v) => v.visitId === template.visitId) ? newId : template.visitId,
      studyCode: `MFU-CR-2026-${String(nextNum).padStart(3, '0')}`,
      capturedAt: timeStr,
      syncStatus: isOnline ? 'synced' : 'pending',
    }

    setVisits((prev) => [newVisit, ...prev])
    setSelectedVisitId(newVisit.visitId)
    setExtraIndex((i) => i + 1)
    setLastSyncMessage(`Screened ${newVisit.visitId} from camera folder (${(newVisit.inferenceMs / 1000).toFixed(1)} s).`)
  }

  const handleUploadCustomImage = (dataUrl, filename) => {
    const nextNum = 75 + extraIndex * 3
    const newId = `UP-${String(nextNum).padStart(3, '0')}`
    const now = new Date()
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

    const newVisit = {
      visitId: newId,
      studyCode: filename.replace(/\.[^.]+$/, '').slice(0, 18),
      age: 62,
      site: 'Local Upload',
      capturedAt: timeStr,
      syncStatus: isOnline ? 'synced' : 'pending',
      inferenceMs: 1420,
      rightEye: {
        side: 'OD',
        label: 'Right eye',
        image: dataUrl,
        quality: 'gradable',
        glaucomaScore: 0.72,
        vcdr: 0.65,
        attempt: 1,
        note: 'Elevated vertical cup-to-disc ratio (0.65)',
        overlay: { discCx: 37, discCy: 48, discRx: 5.0, discRy: 7.5, cupCx: 37.2, cupCy: 48, cupRx: 3.2, cupRy: 4.9 },
      },
      leftEye: {
        side: 'OS',
        label: 'Left eye',
        image: '/samples/HH40481_0200_L.png',
        quality: 'gradable',
        glaucomaScore: 0.21,
        vcdr: 0.36,
        attempt: 1,
        note: 'Within normal screening range',
        overlay: { discCx: 65.2, discCy: 50.5, discRx: 4.7, discRy: 7.3, cupCx: 64.9, cupCy: 50.5, cupRx: 1.7, cupRy: 2.6 },
      },
      decision: null,
      decisionNotes: '',
      reviewedAt: null,
    }

    setVisits((prev) => [newVisit, ...prev])
    setSelectedVisitId(newVisit.visitId)
    setExtraIndex((i) => i + 1)
    setLastSyncMessage(`Uploaded and screened "${filename}" locally.`)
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
        onChangeView={setActiveView}
        isOnline={isOnline}
        onToggleOnline={handleToggleOnline}
        waitingReviewCount={waitingReviewCount}
      />

      <main className="sl-main">
        {activeView === 'outreach' ? (
          <OutreachRoundView
            visits={visits}
            selectedVisit={selectedVisit}
            onSelectVisit={setSelectedVisitId}
            isOnline={isOnline}
            isSyncing={isSyncing}
            pendingSyncCount={totalPendingSyncCount}
            onSyncNow={handleSyncNow}
            onGoOnlineAndSync={handleGoOnlineAndSync}
            onRetakeEye={handleRetakeEye}
            onCaptureNewVisit={handleCaptureNewVisit}
            onUploadCustomImage={handleUploadCustomImage}
            onOpenInReview={handleOpenInReview}
            onDownloadPDF={handleDownloadPDF}
            isExporting={isExporting}
            lastSyncMessage={lastSyncMessage}
          />
        ) : (
          <OphthalmologistReviewView
            visits={visits}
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
