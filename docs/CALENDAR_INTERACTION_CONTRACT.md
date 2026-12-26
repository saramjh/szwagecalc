# Calendar layout and interaction ownership

## Layout contract
- Calendar cell height belongs to `calendar-cell-layout.css`. Seven equal columns, uniform row height based only on available viewport and explicit job display preference, never on the date, weekday, holiday label, recorded hours, record count, or pending pay state.
- Default cell heights at normal font size: 76px at <=700px, 88px at 701-900px, 100px above 900px. Job-name display uses 92px, 100px and 112px respectively. The page scrolls vertically if the full month cannot fit the screen; it does not compress the calendar to fit the current fold. All date numbers share the first row and size.
- FittedDayBadge owns duration display only. Keep full exact minutes accessible in the date label and badge title. Strip redundant decimal zero on compact cells. At genuinely narrow badge widths (<43px at normal font size), count and duration get separate, consistent rows; where space allows, count and duration are on one line. The duration is never split into multiple lines. Oversized counts or values can use a stacked fallback, but never resize the cell. Never alter stored time or pay logic.
- Holiday names, duration, pending status, and job detail occupy their own regions. Preserve focus outlines, date interaction, and full holiday in accessible label/detail.

## Interaction contract
- CalendarMonthGrid owns horizontal touch intent and month motion; the viewport limits it to the date grid. The single motion track owns translation; individual date cells never scale while swiping. Arrow buttons and Today use the same directional transition.
- Lock axis only after 10px of movement. Horizontal needs x > 1.3 * y; vertical needs y > 1.2 * x. Ambiguous gestures remain undecided. Native vertical scrolling and pinch zoom are not prevented.
- Commit exactly one month only if horizontal movement reaches max(48px, min(84px, 18% of the viewport width)) and remains sufficiently horizontal. Left = next, right = previous. Short or cancelled horizontal drag settles at zero, without opening a date. A second touch cancels. Ignore lost capture events from the child when the viewport takes capture.
- Capture click suppression only for pointer-generated click after horizontal intent; allow new taps and keyboard activation. Native focus feedback remains independent. Reduced-motion preference disables translations without disabling navigation.
- Do not restore dynamic per-row height selectors, viewport-fit scaling, or grid transform animation elsewhere in CSS.

## Release checks
- Test 320, 360, 375, 390, 430, 768, 1024 and 1440 CSS pixel widths; Chrome and WebKit; light/dark; job color/name; empty, holiday, recorded and pending states. Check equal cell heights, exact date anchor, badge count and duration bounds, 10h through 23.5h and synthetic high-count/hours, and no horizontal overflow.
- Check actual touch (Chrome CDP) for left/right commit, short drag, axis lock, cancellation, multitouch, native vertical scroll, ordinary date tap, and arrow navigation. WebKit synthetic pointer sequence and native tap are distinct evidence from a physical iPhone swipe. Do not claim real-device physical QA unless performed.
- All testing uses fixture data, not customer data.

## Time-only records and pay follow-up
- A time-only record is saved and displayed with its actual duration; avoid repeating unexplained pending-pay text inside each calendar cell. Mark the badge with non-geometric inset styling and expose the review count through its accessible name. The date still opens the existing record detail.
- CalendarPaySummary owns the month amount slot. If all records are time-only, use the real payroll review action instead of a zero or ambiguous amount. Mixed months retain the calculated amount and replace the existing excluded-record hint with the review action. The fairy points at that control when available, and the same scope opens the real review workflow. Review is optional until the user knows their conditions; never block further time entry. On successful explicit payroll save the resolved record loses the pending styling and the corresponding prompt disappears. The adjacent dashboard content is included in fairy placement protection.
