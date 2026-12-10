import {recordEditorJobs} from './recordEditorJobs'
const active={id:'a'},archived={id:'b',is_deleted:true}
test('archive edit uses only original historical job and does not allow new archived work',()=>{
 expect(recordEditorJobs([active],[active,archived],{job_id:'b'})).toEqual([archived])
 expect(recordEditorJobs([active,archived],[active,archived],null)).toEqual([active])
 expect(recordEditorJobs([active],[active],{job_id:'missing'})).toEqual([])
 expect(recordEditorJobs([active],[active,archived],{job_id:'a'})).toEqual([active])
})
