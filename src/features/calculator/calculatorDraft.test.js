import {validateCalculatorDraft} from "./calculatorDraft"
const now=10000000
const draft={version:1,createdAt:now,start:"23:17",end:"01:02",rate:12000,breakMinutes:0,amount:21000}
test("overnight calculation and exact payload",()=>expect(validateCalculatorDraft(draft,now)).toEqual(draft))
test.each([{amount:1},{breakMinutes:105},{createdAt:now-1800001},{start:"25:00"},{rate:-1},{end:"23:17"}])("invalid draft rejected %j",patch=>expect(validateCalculatorDraft({...draft,...patch},now)).toBeNull())
