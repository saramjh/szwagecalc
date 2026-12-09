import {estimateEmployeeTax} from './employeeTax'
import table from './nts20260301.json'
const sample={month:'2026-12',taxable:2000000,family:1,children:0,withholdingPercent:100,secondary:false}
test('2026 official 646 contiguous rows, 11 family columns',()=>{expect(table.rows).toHaveLength(646);expect(table.rows.every((r,i)=>r.length===13&&(!i||table.rows[i-1][1]===r[0]))).toBe(true)})
test('official table amounts, lower inclusive upper exclusive',()=>{expect(estimateEmployeeTax(sample)).toMatchObject({incomeTax:19520,localTax:1950});expect(estimateEmployeeTax({...sample,taxable:2009999})).toMatchObject({incomeTax:19520});expect(estimateEmployeeTax({...sample,family:2})).toMatchObject({incomeTax:14750,localTax:1470})})
test('2026 child credit 20,830/45,830/33,330 not stale 2024 rules',()=>expect(estimateEmployeeTax({...sample,taxable:3000000,family:3,children:1})).toMatchObject({basisAmount:31940,childCredit:20830,incomeTax:11110,localTax:1110}))
test('80/120 percent rate choice',()=>{expect(estimateEmployeeTax({...sample,withholdingPercent:80})).toMatchObject({incomeTax:15610});expect(estimateEmployeeTax({...sample,withholdingPercent:120})).toMatchObject({incomeTax:23420})})
test.each([{month:'2026-02'},{month:'2027-01'},{taxable:769999},{taxable:10000000},{family:12},{family:1,children:1},{secondary:true,family:2},{withholdingPercent:90}])('unverified policy or range rejected %j',change=>expect(estimateEmployeeTax({...sample,...change})).toBeNull())
