import { INITIAL_OUTREACH_VISITS } from '../services/secondlookData'
import {
  OUTCOME_META,
  DECISION_META,
  DEFAULT_GLAUCOMA_THRESHOLD,
  screenEye,
  summarizeVisitFlags,
} from '../services/secondlookRules'
import FundusViewer from './FundusViewer'
import './DocumentFigure.css'

/**
 * Print layouts for the entry form: /?figure=3 (field laptop) and /?figure=4 (review portal).
 * 680px wide, so 14.5px text prints at about 8.8pt in the form's 14.6cm column.
 */
const outcomeOf = (eye) => screenEye(eye.quality, eye.glaucomaScore, DEFAULT_GLAUCOMA_THRESHOLD, eye.attempt)

const visit = INITIAL_OUTREACH_VISITS[0]
const pendingCount = INITIAL_OUTREACH_VISITS.filter((v) => v.syncStatus !== 'synced').length

const CLOSE_UP = 4.2

/** Places the enlarged 3:2 photograph so that the optic disc is in the middle of the square. */
function closeUpStyle({ discCx, discCy }) {
  return {
    width: `${150 * CLOSE_UP}%`,
    height: `${100 * CLOSE_UP}%`,
    left: `${50 - discCx * 1.5 * CLOSE_UP}%`,
    top: `${50 - discCy * CLOSE_UP}%`,
  }
}

function Photo({ eye, closeUp = false }) {
  return (
    <div className={closeUp ? 'df-photo is-close-up' : 'df-photo'}>
      <div className="df-photo-frame" style={closeUp ? closeUpStyle(eye.overlay) : undefined}>
        <FundusViewer eye={eye} />
      </div>
    </div>
  )
}

function Frame({ title, children }) {
  return (
    <figure className="df-figure">
      <div className="df-screen">
        <header className="df-head">
          <img src="/favicon.svg" alt="" />
          <b>SecondLook</b>
          <span>{title}</span>
          <strong>CONCEPT MOCKUP</strong>
        </header>
        {children}
      </div>
      <figcaption>Real fundus photographs with invented values and outlines. Not output from a working system.</figcaption>
    </figure>
  )
}

function OutreachFigure() {
  return (
    <Frame title="Outreach round">
      <div>
        <div className="df-visit">
          <span>Visit <strong>{visit.visitId}</strong>&ensp;Age {visit.age}</span>
          <span><strong>Offline</strong>: {pendingCount} results waiting to sync</span>
        </div>
        <div className="df-eyes">
          {[visit.rightEye, visit.leftEye].map((eye) => {
            const meta = OUTCOME_META[outcomeOf(eye)]
            return (
              <section className="df-eye" key={eye.side}>
                <div className="df-inset-photo">
                  <Photo eye={eye} />
                  {eye.overlay && <Photo eye={eye} closeUp />}
                </div>
                <div className="df-eye-text">
                  <h2>{eye.label}</h2>
                  <p className={`df-outcome is-${meta.tone}`}>{meta.label}</p>
                  {eye.overlay ? (
                    <p>Vertical cup-to-disc ratio <b>{eye.vcdr.toFixed(2)}</b></p>
                  ) : (
                    <p>{eye.note}</p>
                  )}
                </div>
              </section>
            )
          })}
        </div>
        <p className="df-next">
          <strong>Next step:</strong> an ophthalmologist will review these images. This is not a diagnosis.
        </p>
      </div>
    </Frame>
  )
}

function ReviewFigure() {
  // Shown after the laptop has synced, so DEMO-014 has reached the queue.
  const queue = INITIAL_OUTREACH_VISITS.slice(0, 4)
  const eye = visit.rightEye
  return (
    <Frame title="Ophthalmologist review">
      <div className="df-review">
        <aside>
          <h2>Waiting for review</h2>
          {queue.map((v) => (
            <div key={v.visitId} className={v === visit ? 'df-case is-selected' : 'df-case'}>
              <span>{v.visitId}</span>
              <small>{summarizeVisitFlags(outcomeOf(v.rightEye), outcomeOf(v.leftEye))}</small>
            </div>
          ))}
        </aside>
        <div className="df-case-card">
        <div className="df-reading">
          <div className="df-inset-photo">
            <Photo eye={eye} />
            <Photo eye={eye} closeUp />
          </div>
          <p>White: disc outline<br />Blue dashes: cup outline</p>
        </div>
        <div className="df-decision">
          <h2>{visit.visitId}, {eye.label.toLowerCase()}</h2>
          <p className="df-ai">AI result: <strong>{OUTCOME_META[outcomeOf(eye)].label}</strong></p>
          <p>Vertical cup-to-disc ratio <b>{eye.vcdr.toFixed(2)}</b></p>
          {Object.values(DECISION_META).map((d, i) => (
            <div key={d.code} className={i === 0 ? 'df-button is-primary' : 'df-button'}>{d.label}</div>
          ))}
        </div>
        </div>
      </div>
    </Frame>
  )
}

export default function DocumentFigure({ number }) {
  return number === '4' ? <ReviewFigure /> : <OutreachFigure />
}
