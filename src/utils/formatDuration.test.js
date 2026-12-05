import {formatDurationMinutes} from "./formatDuration"
test.each([[0,"0분"],[5,"5분"],[60,"1시간"],[61,"1시간 1분"],[1439,"23시간 59분"],[1470,"24시간 30분"],[24480,"408시간"]])("formats %s minutes without decimal rounding", (n,text)=>expect(formatDurationMinutes(n)).toBe(text))
