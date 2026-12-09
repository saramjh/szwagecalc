import React,{useState} from 'react'
import {render,screen,fireEvent,within} from '@testing-library/react'
import ContractScheduleFields,{weeklyContractMinutes} from './ContractScheduleFields'
import {emptyPremiumPolicy} from './jobPremiumPolicy'
function Harness({initial}){const [p,setP]=useState(initial);return <><ContractScheduleFields draft={p} update={v=>setP(old=>({...old,...v}))}/><output data-testid="stored">{JSON.stringify(p)}</output></>}
test('weekday preset is optional, Monday first, 7h30 stored as 450 minutes, rest day updates sum',()=>{
 render(<Harness initial={emptyPremiumPolicy('2026-12-01')}/>)
 expect(screen.queryByLabelText('월요일 계약 근무시간 시간')).toBeNull()
 fireEvent.change(screen.getByLabelText('평소 근무 일정'),{target:{value:'weekday'}})
 expect(screen.getByLabelText('월요일 계약 근무시간 시간').value).toBe('0')
 fireEvent.click(screen.getByRole('button',{name:'월~금 8시간 예시 적용'}))
 expect(screen.getByText('40시간',{exact:true})).toBeTruthy()
 fireEvent.change(screen.getByLabelText('월요일 계약 근무시간 시간'),{target:{value:'7'}})
 fireEvent.change(screen.getByLabelText('월요일 계약 근무시간 분'),{target:{value:'30'}})
 expect(screen.getByText('39시간 30분',{exact:true})).toBeTruthy()
 expect(JSON.parse(screen.getByTestId('stored').textContent).dayMinutes[1]).toBe(450)
 fireEvent.click(screen.getByRole('button',{name:'금요일 휴무 설정'}))
 expect(screen.getByText('31시간 30분',{exact:true})).toBeTruthy()
 expect(within(screen.getByRole('group',{name:'금요일 계약 근무시간'})).getByLabelText('금요일 계약 근무시간 시간').value).toBe('0')
})
test('fixed weekly total uses explicitly selected days; legacy unchanged',()=>{expect(weeklyContractMinutes({schedule:'fixed',fixedMinutes:450,fixedDays:[1,2,3]})).toBe(1350);expect(weeklyContractMinutes({schedule:'fixed',fixedMinutes:480})).toBeNull();expect(weeklyContractMinutes({schedule:'weekday',dayMinutes:Array(7).fill(480)})).toBe(3360)})
