import {recurringPaymentDrafts,normalizeAdditionalPayments,paymentTotals} from './additionalPayments'
test('new work drafts copy per-shift defaults, never imply receipt and income-only does not inherit defaults',()=>{
 const p={mealDefault:10000,recurringPayments:[{kind:'transport',amount:3000,label:''},{kind:'other',amount:2000,label:'복장비'}]}
 const rows=recurringPaymentDrafts(p)
 expect(rows).toHaveLength(3)
 expect(rows.every(r=>r.receivedDate==='')).toBe(true)
 expect(paymentTotals(normalizeAdditionalPayments(rows))).toEqual({total:15000,meal:10000,received:0})
 rows[1].amount='9000'
 expect(recurringPaymentDrafts(p)[1].amount).toBe('3000')
 expect(recurringPaymentDrafts(p,true)).toEqual([{kind:'meal',amount:'',receivedDate:'',label:''}])
 expect(recurringPaymentDrafts(null)).toEqual([{kind:'meal',amount:'',receivedDate:'',label:''}])
})
