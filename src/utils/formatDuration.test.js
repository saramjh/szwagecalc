import {formatDurationMinutes,formatShiftDuration} from "./formatDuration"
test.each([[0,"0분"],[5,"5분"],[60,"1시간"],[61,"1시간 1분"],[1439,"23시간 59분"],[1470,"24시간 30분"],[24480,"408시간"]])("formats %s minutes without decimal rounding", (n,text)=>expect(formatDurationMinutes(n)).toBe(text))

test.each([
 ["09:00","18:00","9시간 0분"],["22:00","06:30","8시간 30분"],
 ["09:00","09:15","15분"],["09:00","09:00","0분"],
 ["09:00:30","09:01:00","0분"],[null,"18:00","0시간 0분"],
 ["25:00","18:00","0시간 0분"]
])("preserves legacy shift display %s to %s",(start,end,expected)=>expect(formatShiftDuration(start,end)).toBe(expected))
