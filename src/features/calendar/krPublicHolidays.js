// Calendar-display facts only. Never import this module into payroll eligibility.
// Verified 2025–2027 civil dates as of 2026-12-25 KST, including later designations.
// Sources: legislation + annual almanac and official notices; dates are facts, not copied prose.
export const KR_PUBLIC_HOLIDAY_SOURCES=Object.freeze({
  2025:["https://www.korea.kr/multi/visualNewsView.do?newsId=148936865","https://www.korea.kr/news/policyNewsView.do?newsId=148938559","https://www.korea.kr/news/policyNewsView.do?newsId=148941443"],
  2026:["https://www.kasa.go.kr/prog/bbsArticle/BBSMSTR_000000000010/view.do?bbsId=B000000000010&nttId=B000000001860Pe2zT3","https://www.law.go.kr/lsInfoP.do?chrClsCd=010102&lsiSeq=285779&viewCls=lsRvsDocInfoR","https://www.law.go.kr/nwRvsLsInfoR.do?lsiSeq=285439","https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2026"],
  2027:["https://www.kasa.go.kr/prog/plcyBrf/brief/kor/sub01_01_04/view.do?mno=sub01_01_04&plcyBrfNo=431","https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2027"]
})
const days=Object.freeze({
  2025:Object.freeze({
    "01-01":"신정","01-27":"임시공휴일","01-28":"설 연휴","01-29":"설날","01-30":"설 연휴",
    "03-01":"삼일절","03-03":"삼일절 대체공휴일","05-05":"어린이날, 부처님오신날","05-06":"대체공휴일",
    "06-03":"대통령선거 임시공휴일","06-06":"현충일","08-15":"광복절","10-03":"개천절","10-05":"추석 연휴","10-06":"추석","10-07":"추석 연휴","10-08":"추석 대체공휴일","10-09":"한글날","12-25":"성탄절"
  }),
  2026:Object.freeze({
    "01-01":"신정","02-16":"설 연휴","02-17":"설날","02-18":"설 연휴","03-01":"삼일절","03-02":"삼일절 대체공휴일",
    "05-01":"노동절","05-05":"어린이날","05-24":"부처님오신날","05-25":"부처님오신날 대체공휴일","06-03":"전국동시지방선거","06-06":"현충일","07-17":"제헌절",
    "08-15":"광복절","08-17":"광복절 대체공휴일","09-24":"추석 연휴","09-25":"추석","09-26":"추석 연휴","10-03":"개천절","10-05":"개천절 대체공휴일","10-09":"한글날","12-25":"성탄절"
  }),
  2027:Object.freeze({
    "01-01":"신정","02-06":"설 연휴","02-07":"설날","02-08":"설 연휴","02-09":"설 대체공휴일","03-01":"삼일절",
    "05-01":"노동절","05-03":"노동절 대체공휴일","05-05":"어린이날","05-13":"부처님오신날","06-06":"현충일","07-17":"제헌절","07-19":"제헌절 대체공휴일",
    "08-15":"광복절","08-16":"광복절 대체공휴일","09-14":"추석 연휴","09-15":"추석","09-16":"추석 연휴","10-03":"개천절","10-04":"개천절 대체공휴일","10-09":"한글날","10-11":"한글날 대체공휴일","12-25":"성탄절","12-27":"성탄절 대체공휴일"
  })
})
export function publicHolidayCoverage(year){return Object.prototype.hasOwnProperty.call(days,String(year))}
export function getKrPublicHoliday(date){
 if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!publicHolidayCoverage(date.slice(0,4)))return null
 const name=days[date.slice(0,4)][date.slice(5)]
 if(!name)return null
 const shortName=name.includes("대체공휴일")?"대체휴일":name.includes("선거")?"선거일":name.includes(",")?"어린이날 외":name==="부처님오신날"?"부처님오신날":name
 return {name,shortName,labelParts:holidayLabelParts(shortName)}
}

// Keep short labels at natural word boundaries. The full official name stays
// in the date button's accessible label and the date detail view.
export function holidayLabelParts(shortName){
 const parts={"부처님오신날":["부처님","오신날"],"임시공휴일":["임시","공휴일"],"대체휴일":["대체","휴일"],"어린이날 외":["어린이날","외"],"설 연휴":["설","연휴"],"추석 연휴":["추석","연휴"]}
 return parts[shortName]||[shortName]
}
