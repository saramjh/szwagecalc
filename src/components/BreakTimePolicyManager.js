import React, { useState, useEffect } from "react"
// 🚀 트리셰이킹 최적화: 개별 import
import { PlusIcon, Trash2Icon } from "lucide-react"
import DurationFields from "../features/payroll/DurationFields"
import { DEFAULT_BREAK_POLICIES, createBreakPolicy, validateBreakPolicies, formatBreakTime } from "../utils/breakTime"

/**
 * 🎨 이토스 토스 스타일 휴게시간 정책 관리 컴포넌트
 * 
 * 디자인 철학:
 * 1. 점진적 정보 공개 (Progressive Disclosure)
 * 2. 실시간 피드백 
 * 3. 직관적인 시각적 계층구조
 * 4. 모바일 우선 터치 친화적 인터페이스
 */
const BreakTimePolicyManager = ({ 
  policies = DEFAULT_BREAK_POLICIES, 
  onPoliciesChange,
  enabled = true,
  onEnabledChange,
  paid = false,
  onPaidChange 
}) => {
  const [localPolicies, setLocalPolicies] = useState(policies)
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)

  useEffect(() => {
    setLocalPolicies(policies)
  }, [policies])

  // 정책 변경 핸들러
  const handlePolicyChange = (index, field, value) => {
    const newPolicies = [...localPolicies]
    newPolicies[index] = { ...newPolicies[index], [field]: Number(value) }
    setLocalPolicies(newPolicies)
    
    onPoliciesChange(newPolicies)
  }

  // Add only a range with possible clock durations.
  const lastEnd = Math.max(0, ...localPolicies.map(rule => Number(rule.maxHours)))
  const canAddPolicy = Number.isFinite(lastEnd) && lastEnd < 24
  const handleAddPolicy = () => {
    if (!canAddPolicy) return
    const newPolicy = createBreakPolicy(lastEnd, Math.min(lastEnd + 4, 24), lastEnd > 0.5 ? 30 : 0)
    const newPolicies = [...localPolicies, newPolicy]
    setLocalPolicies(newPolicies)
    onPoliciesChange(newPolicies)
  }

  // 정책 삭제
  const handleDeletePolicy = (index) => {
    if (localPolicies.length <= 1) return // 최소 1개 정책은 유지
    
    const newPolicies = localPolicies.filter((_, i) => i !== index)
    setLocalPolicies(newPolicies)
    onPoliciesChange(newPolicies)
  }

  // 기본값으로 리셋
  const handleResetToDefault = () => {
    setLocalPolicies(DEFAULT_BREAK_POLICIES)
    onPoliciesChange(DEFAULT_BREAK_POLICIES)
  }

  return (
    <div className="ledger-break-policy space-y-4">
      {/* 🎯 이토스 디자인: 메인 토글 - 가장 눈에 띄는 위치 */}
      <div className="ledger-policy-toggle flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-dark-navy dark:text-white">휴게시간 정책</h3>
          <p className="text-sm text-medium-gray dark:text-light-gray mt-1">
            설정한 휴게시간을 계산에 반영합니다. 법정 기준은 실제 근로시간과 자유롭게 이용한 휴게시간으로 확인합니다.
          </p>
        </div>
        
        {/* 토스 스타일 토글 스위치 */}
        <button
          role="switch" aria-label="휴게시간 정책" aria-checked={enabled} onClick={() => onEnabledChange(!enabled)}
          className={`ledger-switch relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-mint-green focus:ring-offset-2 ${
            enabled ? 'bg-mint-green' : 'bg-gray-300 dark:bg-gray-600'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* 활성화된 경우에만 세부 설정 표시 */}
      {enabled && (
        <>
          {/* 💰 급여 포함/제외 설정 */}
          <div className="ledger-policy-toggle flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="flex-1">
              <p className="text-sm font-medium text-dark-navy dark:text-white">
                휴게시간 급여 포함
              </p>
              <p className="text-xs text-medium-gray dark:text-light-gray mt-0.5">
                휴게시간도 급여에 포함하여 계산합니다
              </p>
            </div>
            
            <button
              role="switch" aria-label="휴게시간 급여 포함" aria-checked={paid} onClick={() => onPaidChange(!paid)}
              className={`ledger-switch relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                paid ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  paid ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* 📋 현재 정책 요약 표시 */}
          <div className="ledger-policy-panel bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
            <h4 className="text-sm font-semibold text-dark-navy dark:text-white mb-2">
              현재 휴게시간 규칙
            </h4>
            <div className="space-y-2">
              {localPolicies.map((policy, index) => (
                <div key={index} className="flex justify-between items-center text-sm">
                  <span className="text-medium-gray dark:text-light-gray">
                    {policy.minHours}시간 이상 ~ {policy.maxHours}시간 미만
                  </span>
                  <span className="font-medium text-dark-navy dark:text-white">
                    {formatBreakTime(policy.breakMinutes)}
                  </span>
                </div>
              ))}
            </div>

            {/* 🔧 고급 설정 토글 */}
            <button
              onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
              className="w-full mt-3 px-3 py-2 text-sm text-mint-green hover:bg-mint-green/10 rounded-lg transition-colors"
            >
              {isAdvancedOpen ? '간단히 보기' : '세부 설정 편집'}
            </button>
          </div>

          {/* 🛠️ 고급 설정 - 점진적 공개 (모바일 최적화) */}
          {isAdvancedOpen && (
            <div className="ledger-policy-panel bg-white dark:bg-gray-800 rounded-lg p-3 border border-gray-200 dark:border-gray-700">
              <div className="flex justify-between items-center mb-3">
                <h4 className="text-sm font-semibold text-dark-navy dark:text-white">
                  휴게시간 규칙 편집
                </h4>
                <button
                  onClick={handleResetToDefault}
                  className="text-xs text-medium-gray hover:text-dark-navy dark:hover:text-white transition-colors"
                >
                  기본값으로 복원
                </button>
              </div>

              <div className="ledger-policy-rules space-y-2 max-h-40 overflow-y-auto">
                {localPolicies.map((policy, index) => (
                  <div key={index} className="break-rule-editor">
                    <div className="payment-section-title"><strong>휴게시간 규칙 {index+1}</strong>{localPolicies.length>1&&<button type="button" className="ledger-icon-action ledger-danger" aria-label={'휴게 규칙 '+(index+1)+' 삭제'} onClick={()=>handleDeletePolicy(index)}><Trash2Icon size={16}/></button>}</div>
                    <DurationFields label={'규칙 '+(index+1)+' · 출퇴근 시간 이상'} value={Math.round(policy.minHours*60)} max={Math.max(1440,Math.round(policy.minHours*60))} onChange={v=>handlePolicyChange(index,'minHours',Number(v)/60)}/>
                    <DurationFields label={'규칙 '+(index+1)+' · 출퇴근 시간 미만'} value={Math.round(policy.maxHours*60)} max={Math.max(1440,Math.round(policy.maxHours*60))} onChange={v=>handlePolicyChange(index,'maxHours',Number(v)/60)}/>
                    <DurationFields label={'규칙 '+(index+1)+' · 쉬는 시간'} value={policy.breakMinutes} max={1439} onChange={v=>handlePolicyChange(index,'breakMinutes',v)}/>
                    {!validateBreakPolicies(localPolicies)&&<p className="shift-hint" role="status">겹치는 시간 범위가 없고 휴게시간이 최소 근무시간보다 짧아야 저장할 수 있어요.</p>}
                  </div>
                ))}

                {/* 규칙 추가 버튼 */}
                <button
                  onClick={handleAddPolicy}
                  disabled={!canAddPolicy}
                  className="w-full px-3 py-2 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-sm text-medium-gray hover:border-mint-green hover:text-mint-green transition-colors flex items-center justify-center space-x-2"
                >
                  <PlusIcon size={16} />
                  <span>새 규칙 추가</span>
                </button>
                {!canAddPolicy && <p className="shift-hint">마지막 규칙의 종료 범위를 줄이면 새 규칙을 추가할 수 있어요.</p>}
              </div>

              {/* 💡 도움말 (컴팩트) */}
              <div className="ledger-policy-explanation mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                <p className="text-xs text-yellow-800 dark:text-yellow-200">
                  근로기준법: 4~8시간→30분, 8시간이상→1시간
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default BreakTimePolicyManager
