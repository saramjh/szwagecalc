import {storedWage} from "../../utils/payroll"
import {calculateWorkAndBreakTime,calculateBreakTimeWageDifference} from "../../utils/breakTime"
import {parseHHmm} from "../../utils/time"

export const formatDuration = (start_time, end_time) => {
    if (!start_time || !end_time) return '0시간 0분';
    const start = parseHHmm(start_time);
    let end = parseHHmm(end_time);
    if (!start || !end) return '0시간 0분';

    if (end.isBefore(start)) {
        end = end.add(1, "day");
    }

    const minutesTotal = end.diff(start, "minute");
    const hours = Math.floor(minutesTotal / 60);
    const minutes = minutesTotal % 60;

    let formatted = '';
    if (hours > 0) {
        formatted += `${hours}시간 `;
    }
    formatted += `${minutes}분`;

    return formatted.trim();
};

export const formatTotalHours = (totalHours) => {
    if (!Number.isFinite(totalHours) || totalHours === 0) return '0시간 0분';

    const hours = Math.floor(totalHours);
    const minutes = Math.round((totalHours - hours) * 60);

    let formatted = '';
    if (hours > 0) {
        formatted += `${hours}시간 `;
    }
    formatted += `${minutes}분`;

    return formatted.trim();
  };



export function summarizeMonthlyRecords(records,jobsMap,hourlyRatesMap){
		let totalIncome = 0
		let totalHours = 0
		let totalMeal = 0
		let totalBreak = 0
		let totalDiff = 0

        records.forEach((record) => {
			totalIncome += storedWage(record)
			totalMeal += record.meal_allowance || 0

          if (record.start_time && record.end_time) {
                const start = parseHHmm(record.start_time)
                let end = parseHHmm(record.end_time)
                if (start && end) {
                    if (end.isBefore(start)) {
                        end = end.add(1, "day")
                    }
                    totalHours += end.diff(start, "minute") / 60

                    const job = jobsMap.get(record.job_id)
                    if (job) {
                        const workAndBreakTime = calculateWorkAndBreakTime(record.start_time, record.end_time, job)
                        totalBreak += workAndBreakTime.breakTime.breakMinutes

                        if (record.wage_type === "hourly") {
                            const actualHourlyRate = hourlyRatesMap.get(record.id) || 0
                            const wageDiff = calculateBreakTimeWageDifference(
                                record.start_time,
                                record.end_time,
                                job,
                                actualHourlyRate
                            )
                            totalDiff += wageDiff.wageDifference
                        }
                    }
                }
          }
		})

 return {totalGrossIncome:totalIncome,totalWorkHours:totalHours,totalMealAllowance:totalMeal,totalBreakMinutes:totalBreak,totalWageDifference:totalDiff}
}

export function summarizeBreakDeductions(records,hourlyRatesMap){
const jobBreakdownMap = new Map()

records.forEach(record => {
	if (record.wage_type === "hourly" && record.start_time && record.end_time && record.jobs) {
		const jobId = record.job_id
		const jobName = record.jobs.job_name || "알 수 없는 직업"
		const jobColor = record.jobs.color || "#6B7280"

		if (!jobBreakdownMap.has(jobId)) {
			jobBreakdownMap.set(jobId, {
				jobName,
				jobColor,
				totalWageDifference: 0,
				totalBreakMinutes: 0,
				recordCount: 0
			})
		}

		const breakdown = jobBreakdownMap.get(jobId)
		const actualHourlyRate = hourlyRatesMap.get(record.id) || 0

		if (actualHourlyRate > 0) {
			const wageDiff = calculateBreakTimeWageDifference(
				record.start_time, record.end_time, record.jobs, actualHourlyRate
			)
			const workAndBreakTime = calculateWorkAndBreakTime(record.start_time, record.end_time, record.jobs)

			breakdown.totalWageDifference += wageDiff.wageDifference
			breakdown.totalBreakMinutes += workAndBreakTime.breakTime.breakMinutes
			breakdown.recordCount += 1
		}
	}
})

return Array.from(jobBreakdownMap.values()).filter(b => b.totalWageDifference > 0)
}
