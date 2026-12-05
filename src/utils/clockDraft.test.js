import {normalizeClockDraft,validClock} from "./clockDraft"
test.each([["0910","09:10"],["2359","23:59"],["０９１０","09:10"],["00:05","00:05"],["09:","09:"],["",""],["09:7","09:7"],["2460","24:60"]])("clock draft %s stays exact", (a,b)=>expect(normalizeClockDraft(a)).toBe(b))
test.each(["00:00","09:17","23:59"])("valid exact-minute clock %s",v=>expect(validClock(v)).toBe(true))
test.each(["","09","09:","24:00","09:60","abc","09:01:22"])("invalid or incomplete %s cannot be saved",v=>expect(validClock(v)).toBe(false))
