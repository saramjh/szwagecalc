import {weeklyReportReviewActions} from './monthlyReportModel'
test('weekly report uses existing blocked amount action for next exact job/date; base pay guide is independent',()=>{
 const jobs=[{id:'a',job_name:'A'},{id:'b',job_name:'B'},{id:'archived',job_name:'old',is_deleted:true}]
 const rows=[{jobId:'a',weekStart:'2026-12-20',reviewKind:'payroll',reviewDates:['2026-12-21']},{jobId:'a',weekStart:'2026-12-15',reviewKind:'weekly',reviewDates:['2026-12-16']},{jobId:'a',weekStart:'2026-12-01',reviewKind:'weekly',reviewDates:['2026-12-02']},{jobId:'b',weekStart:'2026-12-10',reviewKind:'record',reviewDates:['2026-12-11']},{jobId:'archived',weekStart:'2026-12-20',reviewKind:'weekly',reviewDates:['2026-12-21']}]
 expect(weeklyReportReviewActions(rows,jobs)).toMatchObject([{jobId:'a',kind:'weekly',date:'2026-12-02'},{jobId:'b',kind:'record',date:'2026-12-11'},{jobId:'archived',kind:'record',date:'2026-12-21'}])
 expect(weeklyReportReviewActions([{jobId:'a',reviewKind:'payroll'}],jobs)).toEqual([])
})
