// 🚀 트리셰이킹 최적화: dayjs 공통 유틸리티
import dayjs from "dayjs"

// 필요한 플러그인들만 한 곳에서 확장
import weekOfYear from "dayjs/plugin/weekOfYear"
import isoWeek from "dayjs/plugin/isoWeek"
import isBetween from "dayjs/plugin/isBetween"
import isSameOrAfter from "dayjs/plugin/isSameOrAfter"
import isSameOrBefore from "dayjs/plugin/isSameOrBefore"
import "dayjs/locale/ko"

// 플러그인 확장 (한 번만 실행)
dayjs.extend(weekOfYear)
dayjs.extend(isoWeek)
dayjs.extend(isBetween)
dayjs.extend(isSameOrAfter)
dayjs.extend(isSameOrBefore)
dayjs.locale('ko')

// Report queries include complete ISO weeks at both month boundaries.
export const dateCalc = {
  getReportBoundaries(year, month) {
    const target = dayjs(new Date(year, month, 1))
    return {
      startDate: target.startOf('month').startOf('isoWeek'),
      endDate: target.endOf('month').endOf('isoWeek')
    }
  }
}
export default dayjs
