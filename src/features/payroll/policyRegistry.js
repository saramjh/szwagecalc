// Versioned source-backed rates. An absent period/cap is unavailable, not zero.
export const SOURCE_POLICY = Object.freeze({
 business:'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7902&mi=6466',
 daily:'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7863&mi=2340',
 smallTax:'https://nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7701&mi=2413',
 localTax:'https://www.law.go.kr/LSW/lsLawLinkInfo.do?chrClsCd=010202&lsId=001649&lsJoLnkSeq=1000226093&print=print',
 nationalPension:'https://www.nps.or.kr/pnsinfo/ntpsklg/getOHAF0016M0.do?menuId=MN24001108',
 pensionBounds:'https://nps.or.kr/pnsinfo/ntpsklg/getOHAF0038M0.do?menuId=MN24001113&tab=tab5',
 health2026:'https://edi.nhis.or.kr/portal/images/popup/20251204_pop01longdesc.html',
 healthBounds2026:'https://www.nhis.or.kr/lm/lmxsrv/law/lawFullContent.do?SEQ=39&SEQ_HISTORY=595294',
 care2026:'https://www.mohw.go.kr/menu.es?mid=a10712030100',
 health2027:'https://www.mohw.go.kr/gallery.es?act=view&b_list=12&bid=0003&cg_code=C03&keyField=&list_no=380402&mid=a10607030000&nPage=1&orderby=&vlist_no_npage=2',
 care2027:'https://mohw.go.kr/gallery.es?act=view&b_list=12&bid=0003&cg_code=&keyField=&list_no=380579&mid=a10607030000&nPage=1&orderby=&vlist_no_npage=3',
 employment:'https://moel.go.kr/info/astmgmt/employ/employList.do',
 rounding:'https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1031067671'
})
export function policyForMonth(month){
 if(!/^202[67]-(0[1-9]|1[0-2])$/.test(month||''))return null
 const year=Number(month.slice(0,4)),early=month<'2026-07',pensionCap=month<'2027-07'?(early?[400000,6370000]:[410000,6590000]):null
 return {id:'kr-payroll-reviewed-20261209-'+month,month,pensionRate:year===2026?475:500,pensionCap,
 // Rates are integer basis points, care uses a percentage of the health premium.
 healthRate:719,healthTotalCap:year===2026?[20160,9183480]:null,careRate:year===2026?1314:1390,
 employmentRate:year===2026?90:null, // do not assert unverified 2027 employment policy
 sources:SOURCE_POLICY}
}
