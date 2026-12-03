// Fetch only rate histories that can overlap the selected records. One paginated
// read per bounded set instead of a serial network request per work record.
export function matchHourlyRates(records, history) {
  const byJob = new Map(), result = new Map()
  for (const rate of history) {
    if (!byJob.has(rate.job_id)) byJob.set(rate.job_id, [])
    byJob.get(rate.job_id).push(rate)
  }
  for (const record of records) {
    if (record.wage_type !== "hourly" || !record.job_id || !record.date) continue
    const matches = (byJob.get(record.job_id) || []).filter(rate =>
      rate.effective_date <= record.date && (rate.end_date == null || rate.end_date >= record.date))
    // An overlapping rate history is ambiguous: keep the recorded amount,
    // and do not produce a misleading current-policy estimate.
    if (matches.length === 1 && Number.isFinite(Number(matches[0].hourly_rate))) {
      result.set(record.id, Number(matches[0].hourly_rate))
    }
  }
  return result
}

export async function fetchHourlyRateMap(client, userId, records) {
  const relevant = records.filter(r => r.wage_type === "hourly" && r.job_id && /^\d{4}-\d{2}-\d{2}$/.test(r.date))
  if (!relevant.length) return new Map()
  const ids = [...new Set(relevant.map(r=>r.job_id))]
  const dates = relevant.map(r=>r.date).sort()
  const first = dates[0], last = dates[dates.length-1]
  const history = [], pageSize = 500, batchSize = 50
  for (let i = 0; i < ids.length; i += batchSize) {
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await client.from("hourly_rate_history")
        .select("id,job_id,hourly_rate,effective_date,end_date")
        .eq("user_id", userId)
        .in("job_id", ids.slice(i,i+batchSize))
        .lte("effective_date",last)
        .or("end_date.is.null,end_date.gte."+first)
        .order("id")
        .range(offset,offset+pageSize-1)
      if (error) throw error
      history.push(...(data || []))
      if (!data || data.length < pageSize) break
    }
  }
  return matchHourlyRates(relevant, history)
}
