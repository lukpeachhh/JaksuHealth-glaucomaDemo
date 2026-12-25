import {
  OUTCOME_META,
  DECISION_META,
  DEFAULT_GLAUCOMA_THRESHOLD,
  screenEye,
  getVisitNextStep,
} from '../../services/secondlookRules'
import './ReportTemplate.css'

const ReportTemplate = ({ visit }) => {
  if (!visit) return null

  const now = new Date()
  const dateStr = now.toLocaleDateString('en-GB')
  const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

  const rightOutcome = screenEye(
    visit.rightEye.quality,
    visit.rightEye.glaucomaScore,
    DEFAULT_GLAUCOMA_THRESHOLD,
    visit.rightEye.attempt
  )
  const leftOutcome = screenEye(
    visit.leftEye.quality,
    visit.leftEye.glaucomaScore,
    DEFAULT_GLAUCOMA_THRESHOLD,
    visit.leftEye.attempt
  )

  const rightMeta = OUTCOME_META[rightOutcome]
  const leftMeta = OUTCOME_META[leftOutcome]
  const nextStep = getVisitNextStep(rightOutcome, leftOutcome)
  const decisionMeta = visit.decision ? DECISION_META[visit.decision] : null

  return (
    <div id="pdf-report-content" className="report-container">
      {/* 1. HEADER */}
      <div className="report-header">
        <div className="header-left">
          <h1 className="brand-title">
            <span className="brand-jaksu">JaksuHealth</span>
            <span className="brand-sep"> | </span>
            <span className="brand-health">SecondLook</span>
          </h1>
          <p className="brand-subtitle">
            Community Glaucoma &amp; Media Opacity Screening Report
          </p>
          <p className="brand-subtitle"><strong>CONCEPT MOCKUP:</strong> invented values, not output from a working system</p>
        </div>
        <div className="header-right">
          <p><strong>Date:</strong> {dateStr}</p>
          <p><strong>Time:</strong> {timeStr}</p>
        </div>
      </div>

      {/* 2. VISIT & CLINICAL INFORMATION */}
      <div className="section-container">
        <h3 className="section-title">VISIT INFORMATION</h3>
        <div className="info-grid">
          <div className="info-box">
            <span className="info-label">VISIT ID</span>
            <p className="info-value">{visit.visitId}</p>
          </div>
          <div className="info-box">
            <span className="info-label">DATA</span>
            <p className="info-value">DEMO</p>
          </div>
          <div className="info-box">
            <span className="info-label">PATIENT AGE</span>
            <p className="info-value">{visit.age} years</p>
          </div>
          <div className="info-box">
            <span className="info-label">SCREENING SITE</span>
            <p className="info-value">{visit.site}</p>
          </div>
        </div>
      </div>

      {/* 3. BILATERAL FUNDUS VISUALISATION */}
      <div className="section-container">
        <h3 className="section-title">BILATERAL FUNDUS PHOTOGRAPHS</h3>
        <div className="bilateral-report-images">
          {[
            { eye: visit.rightEye, meta: rightMeta },
            { eye: visit.leftEye, meta: leftMeta },
          ].map(({ eye, meta }) => (
            <div className="report-eye-box" key={eye.side}>
              <div className="report-eye-head">
                <strong>{eye.label} ({eye.side})</strong>
                <span className={`report-badge is-${meta.tone}`}>{meta.label}</span>
              </div>
              <div className="report-img-frame">
                <img src={eye.image} alt={`${eye.label} fundus`} className="report-fundus-img" />
              </div>
              <p className="report-eye-caption">
                {eye.vcdr !== null && eye.vcdr !== undefined
                  ? `Vertical cup-to-disc ratio (VCDR): ${eye.vcdr.toFixed(2)}`
                  : eye.note}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 4. SCREENING METRICS TABLE */}
      <div className="section-container">
        <h3 className="section-title">AUTOMATED SCREENING OUTPUT</h3>
        <table className="analysis-table">
          <thead>
            <tr>
              <th>EYE</th>
              <th>IMAGE QUALITY</th>
              <th>VCDR</th>
              <th>GLAUCOMA SCORE</th>
              <th>SCREENING RESULT</th>
            </tr>
          </thead>
          <tbody>
            {[
              { eye: visit.rightEye, meta: rightMeta },
              { eye: visit.leftEye, meta: leftMeta },
            ].map(({ eye, meta }) => (
              <tr key={eye.side}>
                <td><strong>{eye.label} ({eye.side})</strong></td>
                <td>{eye.quality === 'gradable' ? 'Gradable' : eye.quality === 'media_opacity' ? 'Media opacity' : 'Capture error'}</td>
                <td>{eye.vcdr !== null && eye.vcdr !== undefined ? eye.vcdr.toFixed(2) : '—'}</td>
                <td>{eye.glaucomaScore !== null && eye.glaucomaScore !== undefined ? eye.glaucomaScore.toFixed(2) : '—'}</td>
                <td><strong>{meta.label}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="report-next-step">
          <strong>Next step:</strong> {nextStep.text}
        </div>
      </div>

      {/* 5. OPHTHALMOLOGIST DECISION */}
      <div className="section-container">
        <h3 className="section-title">OPHTHALMOLOGIST REMOTE OVERREAD</h3>
        <div className="report-decision-box">
          <div className="report-decision-row">
            <span>Clinical Decision:</span>
            <strong>{decisionMeta ? decisionMeta.label : 'Pending remote ophthalmologist review'}</strong>
          </div>
          {visit.reviewedAt && (
            <div className="report-decision-row">
              <span>Reviewed At:</span>
              <span>{visit.reviewedAt}</span>
            </div>
          )}
          {visit.decisionNotes && (
            <div className="report-decision-notes">
              <span>Specialist Remarks:</span>
              <p>{visit.decisionNotes}</p>
            </div>
          )}
        </div>
      </div>

      {/* 6. FOOTER */}
      <div className="report-footer">
        <p>
          JaksuHealth SecondLook (Mae Fah Luang University) — Screening support tool only.
          Only an ophthalmologist makes a clinical diagnosis or referral decision.
        </p>
      </div>
    </div>
  )
}

export default ReportTemplate
