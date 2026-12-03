import { parseHHmm, getShiftDurationMinutes } from './time'

test.each(['00:00','09:15','23:59','09:00:00','09:00:30','09:00:00.123456'])('valid clock %s',t=>expect(parseHHmm(t)).not.toBeNull())
test.each(['25:00','12:60','9:10','09:9','foo','',null,'09:00:60','09:00:00.1234567'])('invalid clock %s',t=>expect(parseHHmm(t)).toBeNull())
test.each([
 ['09:00','18:00',540],['23:00','02:00',180],['20:00','09:00',780],
 ['09:00','09:00',0],['09:00:00','09:00',0],['25:00','09:00',null]
])('shift %s to %s = %s minutes',(a,b,minutes)=>expect(getShiftDurationMinutes(a,b)).toBe(minutes))
