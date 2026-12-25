/**
 * JaksuHealth SecondLook — concept mockup dataset.
 *
 * The photographs are real fundus images from /public/samples. Everything else
 * (visit, age, site, scores, cup-to-disc ratios, outlines) is INVENTED for the
 * mockup. None of it is model output or a finding about the person photographed.
 *
 * Eye side follows anatomy, not the file name: in an unmirrored fundus photograph
 * the optic disc sits on the right of the image for a right eye, and on the left
 * for a left eye. The _R / _L suffixes in /public/samples say the opposite.
 */

// Disc ellipse, hand-placed on each photograph, in % of image width / height.
const PHOTOS = {
  // Disc on the right of the image: right eyes
  od40146: { file: 'HH40146_0200_L', disc: { cx: 66.5, cy: 50.4, rx: 5.1, ry: 7.9 } },
  od40481: { file: 'HH40481_0200_L', disc: { cx: 65.1, cy: 51.0, rx: 4.0, ry: 7.3 } },
  od47166: { file: 'HH47166_0200_L', disc: { cx: 64.8, cy: 51.3, rx: 3.8, ry: 6.5 } },
  od60751: { file: 'HH60751_0200_L', disc: { cx: 64.3, cy: 48.5, rx: 4.7, ry: 6.4 } },
  od61365: { file: 'HH61365_0200_L', disc: { cx: 68.8, cy: 52.7, rx: 4.9, ry: 7.3 } },
  // Disc on the left of the image: left eyes
  os36895: { file: 'HH36895_0100_R', disc: { cx: 37.2, cy: 46.2, rx: 4.7, ry: 7.0 } },
  os43038: { file: 'HH43038_0100_R', disc: { cx: 36.3, cy: 48.3, rx: 3.9, ry: 7.2 } },
  os35305: { file: 'HH35305_0400_R', disc: null },
  os35224: { file: 'HH35224_0400_R', disc: null },
}

/** Outlines whose heights always give exactly the ratio shown on screen. */
export function outlinesFor(disc, vcdr) {
  if (!disc || vcdr === null || vcdr === undefined) return null
  return {
    discCx: disc.cx,
    discCy: disc.cy,
    discRx: disc.rx,
    discRy: disc.ry,
    cupCx: disc.cx,
    cupCy: disc.cy,
    cupRx: disc.rx * vcdr,
    cupRy: disc.ry * vcdr,
  }
}

function makeEye(photoKey, fields) {
  const photo = PHOTOS[photoKey]
  const isRight = photoKey.startsWith('od')
  return {
    side: isRight ? 'OD' : 'OS',
    label: isRight ? 'Right eye' : 'Left eye',
    image: `/samples/${photo.file}.png`,
    attempt: 1,
    ...fields,
    overlay: outlinesFor(photo.disc, fields.vcdr),
  }
}

const graded = (photoKey, glaucomaScore, vcdr, extra = {}) =>
  makeEye(photoKey, {
    quality: 'gradable',
    glaucomaScore,
    vcdr,
    note: `Vertical cup-to-disc ratio ${vcdr.toFixed(2)}`,
    ...extra,
  })

const hazy = (photoKey, extra = {}) =>
  makeEye(photoKey, {
    quality: 'media_opacity',
    glaucomaScore: null,
    vcdr: null,
    note: 'Haze from inside the eye',
    ...extra,
  })

// blurEffect is a CSS blur that imitates a bad shot; the photograph itself is sharper.
const badShot = (photoKey, extra = {}) =>
  makeEye(photoKey, {
    quality: 'capture_error',
    glaucomaScore: null,
    vcdr: null,
    blurEffect: true,
    note: 'Out of focus: ask the patient to sit steady and retake the photograph',
    ...extra,
  })

// Generic names: a real place or study number would suggest that a pilot has taken place.
const VAN = 'Van 2'
const HOSPITAL = 'Hospital A'

function makeVisit(number, age, site, capturedAt, syncStatus, rightEye, leftEye, review = {}) {
  return {
    visitId: `DEMO-${number}`,
    age,
    site,
    capturedAt,
    syncStatus,
    rightEye,
    leftEye,
    decision: null,
    decisionNotes: '',
    reviewedAt: null,
    ...review,
  }
}

export const INITIAL_OUTREACH_VISITS = [
  // HH35305 is hazy as photographed, so no haze effect is added to it.
  makeVisit('014', 63, VAN, '09:42', 'pending', graded('od40146', 0.84, 0.71), hazy('os35305')),
  makeVisit('022', 71, VAN, '09:47', 'synced', graded('od60751', 0.79, 0.68), graded('os43038', 0.21, 0.36)),
  makeVisit('031', 58, HOSPITAL, '09:53', 'synced',
    badShot('od47166', { attempt: 2, note: 'Unreadable after 2nd attempt, sent for human review' }),
    graded('os36895', 0.18, 0.34)),
  makeVisit('040', 74, HOSPITAL, '10:01', 'synced',
    hazy('od61365', { hazeEffect: true }), graded('os43038', 0.24, 0.41)),
  makeVisit('053', 67, VAN, '10:08', 'pending',
    graded('od40481', 0.22, 0.38),
    badShot('os35224', {
      retakeResult: { ...graded('os43038', 0.74, 0.66), attempt: 2, blurEffect: false },
    })),
  makeVisit('058', 69, VAN, '10:14', 'pending', graded('od47166', 0.26, 0.4), graded('os36895', 0.81, 0.7)),
  makeVisit('062', 54, VAN, '10:19', 'pending', graded('od40481', 0.14, 0.32), graded('os43038', 0.19, 0.35)),
  makeVisit('065', 61, HOSPITAL, '10:24', 'synced', graded('od47166', 0.17, 0.34), graded('os36895', 0.2, 0.37)),
  makeVisit('071', 76, HOSPITAL, '10:29', 'synced', graded('od61365', 0.88, 0.74), graded('os43038', 0.76, 0.67), {
    decision: 'CALL_TO_HOSPITAL',
    decisionNotes: 'Bilateral vertical cupping, refer for IOP and OCT workup.',
    reviewedAt: '10:42',
  }),
  makeVisit('074', 52, VAN, '10:33', 'synced', graded('od40481', 0.12, 0.3), graded('os36895', 0.15, 0.33)),
  makeVisit('079', 68, HOSPITAL, '10:38', 'synced', graded('od60751', 0.54, 0.56), graded('os43038', 0.25, 0.48), {
    decision: 'NO_REFERRAL_NEEDED',
    decisionNotes: 'Physiologic large disc, symmetric rim intact. Routine annual follow-up.',
    reviewedAt: '10:51',
  }),
  makeVisit('083', 64, VAN, '10:44', 'pending', graded('od47166', 0.18, 0.35), graded('os36895', 0.16, 0.33)),
]

// Visits the "Capture next" button steps through.
export const EXTRA_CAMERA_VISITS = [
  makeVisit('091', 66, VAN, '11:18', 'pending', graded('od40146', 0.77, 0.69), graded('os36895', 0.19, 0.37)),
  makeVisit('098', 59, VAN, '11:27', 'pending', graded('od61365', 0.16, 0.33), hazy('os35305')),
]
