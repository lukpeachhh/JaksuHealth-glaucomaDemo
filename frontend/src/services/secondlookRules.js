/**
 * JaksuHealth SecondLook — Clinical Screening Rules & VCDR Measurement
 * Faithfully implements the deterministic screening rules kept separate
 * from AI models so physicians can inspect and audit every threshold.
 */

// Placeholder for the mockup. The real cut-off applies to the glaucoma score (not the
// cup-to-disc ratio) and will be set on validation images at 95% specificity.
export const DEFAULT_GLAUCOMA_THRESHOLD = 0.5

export const OUTCOME_META = {
  GLAUCOMA_SUSPECT: {
    code: 'GLAUCOMA_SUSPECT',
    label: 'Glaucoma Suspect',
    shortLabel: 'Glaucoma',
    tone: 'danger',
    description: 'Clear image with a glaucoma score at or above the referral threshold.',
  },
  MEDIA_OPACITY_SUSPECT: {
    code: 'MEDIA_OPACITY_SUSPECT',
    label: 'Media Opacity Suspect',
    shortLabel: 'Media Opacity',
    tone: 'warning',
    description: 'Haze from inside the eye (e.g., cataract or corneal opacity). Needs ophthalmologist review.',
  },
  RETAKE: {
    code: 'RETAKE',
    label: 'Retake Needed',
    shortLabel: 'Retake',
    tone: 'neutral',
    description: 'Capture error detected (focus, alignment, or flash). Ask staff to retake the photograph.',
  },
  HUMAN_REVIEW: {
    code: 'HUMAN_REVIEW',
    label: 'Human Review',
    shortLabel: 'Unreadable image',
    tone: 'review',
    description: 'Image could not be graded reliably after retake. Routed to ophthalmologist for manual review.',
  },
  NO_REFERRAL: {
    code: 'NO_REFERRAL',
    label: 'No Referral',
    shortLabel: 'No Referral',
    tone: 'safe',
    description: 'No glaucoma or media opacity flags detected. Note: a screening pass is not proof of healthy eyes.',
  },
}

export const DECISION_META = {
  CALL_TO_HOSPITAL: {
    code: 'CALL_TO_HOSPITAL',
    label: 'Call patient to hospital',
    tone: 'danger',
  },
  NO_REFERRAL_NEEDED: {
    code: 'NO_REFERRAL_NEEDED',
    label: 'No referral needed',
    tone: 'safe',
  },
  IMAGE_NOT_USABLE: {
    code: 'IMAGE_NOT_USABLE',
    label: 'Image not usable',
    tone: 'review',
  },
}

/**
 * Vertical cup-to-disc ratio (VCDR) from 2D binary masks, or null when no disc is found.
 * Matches vertical_cdr(disc_mask, cup_mask) specification.
 */
export function verticalCDR(discMask, cupMask) {
  if (!Array.isArray(discMask) || discMask.length === 0) return null
  const discRows = []
  const cupRows = []

  for (let r = 0; r < discMask.length; r++) {
    const discRow = discMask[r]
    const cupRow = cupMask?.[r]
    let hasDisc = false
    let hasCupInDisc = false
    for (let c = 0; c < discRow.length; c++) {
      if (discRow[c]) {
        hasDisc = true
        if (cupRow && cupRow[c]) hasCupInDisc = true
      }
    }
    if (hasDisc) discRows.push(r)
    if (hasCupInDisc) cupRows.push(r)
  }

  if (discRows.length === 0) return null
  if (cupRows.length === 0) return 0.0

  const discSpan = discRows[discRows.length - 1] - discRows[0] + 1
  const cupSpan = cupRows[cupRows.length - 1] - cupRows[0] + 1
  return cupSpan / discSpan
}

/**
 * Turn model outputs for one eye into a deterministic screening result.
 * Matches screen_eye(quality, glaucoma_score, threshold, attempt=1).
 */
export function screenEye(quality, glaucomaScore, threshold = DEFAULT_GLAUCOMA_THRESHOLD, attempt = 1) {
  if (quality === 'capture_error') {
    return attempt < 2 ? 'RETAKE' : 'HUMAN_REVIEW'
  }
  if (quality === 'media_opacity') {
    return 'MEDIA_OPACITY_SUSPECT'
  }
  if (quality !== 'gradable' || glaucomaScore === null || glaucomaScore === undefined || Number.isNaN(glaucomaScore)) {
    return 'HUMAN_REVIEW'
  }
  return glaucomaScore >= threshold ? 'GLAUCOMA_SUSPECT' : 'NO_REFERRAL'
}

/**
 * Single-key shortcuts record clinical decisions, so browser combinations (Ctrl+1 switches tab,
 * Ctrl+R reloads) and held-down keys must never count as one.
 */
export function isPlainShortcut({ ctrlKey, metaKey, altKey, repeat }) {
  return !ctrlKey && !metaKey && !altKey && !repeat
}

/**
 * One flagged or unreadable eye is enough to send the patient for specialist overread.
 * Matches needs_overread(left, right).
 */
export function needsOverread(leftOutcome, rightOutcome) {
  return [leftOutcome, rightOutcome].some(
    (result) => result !== 'NO_REFERRAL' && result !== 'RETAKE'
  )
}

/**
 * Build a concise, clinically responsible next-step guidance message for field staff.
 */
export function getVisitNextStep(rightOutcome, leftOutcome) {
  if (rightOutcome === 'RETAKE' || leftOutcome === 'RETAKE') {
    return {
      tone: 'warning',
      title: 'Retake required before completing visit',
      text: 'One or more photographs had a capture error. Ask the patient to sit steady and retake the flagged eye. If the second attempt also fails, the image will be sent for human review.',
    }
  }
  if (needsOverread(leftOutcome, rightOutcome)) {
    return {
      tone: 'review',
      title: 'Queued for remote ophthalmologist review',
      text: 'An ophthalmologist will review these images before the patient is asked to travel to hospital. This is a screening result, not a diagnosis.',
    }
  }
  return {
    tone: 'safe',
    title: 'No referral flagged by screening rules',
    text: 'No glaucoma or media opacity signs crossed the screening threshold. Continue routine diabetic eye follow-up — a clear screening result is not proof of healthy eyes.',
  }
}

/**
 * Summarize flagged reasons for the Ophthalmologist Review queue list.
 */
export function summarizeVisitFlags(rightOutcome, leftOutcome) {
  const tags = []
  for (const outcome of [rightOutcome, leftOutcome]) {
    const label = OUTCOME_META[outcome]?.shortLabel
    if (outcome !== 'NO_REFERRAL' && outcome !== 'RETAKE' && label && !tags.includes(label)) {
      tags.push(label)
    }
  }
  return tags.length > 0 ? tags.join(', ') : 'Routine'
}
