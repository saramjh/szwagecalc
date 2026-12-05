import {encodeCsv,safeCsvText,downloadCsv} from "./csv"

test("preserves quoted CSV fields, Korean text, blank rows and numbers",()=>{
 expect(encodeCsv([["날짜","직업명","금액"],["2026-12-05",'카페, "주말"',12000],[],[null,"a\nb",-100]])).toBe('"날짜","직업명","금액"\n"2026-12-05","카페, ""주말""","12000"\n\n"","a\nb","-100"')
})
test.each(["=1+1"," +1","\t@SUM(1)","-2"] )("protects formula-like text %s",value=>{
 expect(safeCsvText(value)).toBe("'"+value)
})
test("normal text remains unchanged",()=>{
 expect(safeCsvText("카페")).toBe("카페")
 expect(safeCsvText(null)).toBe("")
})
test("download releases object URL and removes link even if clicking fails",()=>{
 const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL
 URL.createObjectURL=jest.fn(()=>"blob:csv-test")
 URL.revokeObjectURL=jest.fn()
 const click=jest.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{throw Error("blocked")})
 try{
  expect(()=>downloadCsv([["a"]],"records.csv")).toThrow("blocked")
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:csv-test")
  expect(document.querySelector('a[download="records.csv"]')).toBeNull()
 }finally{click.mockRestore();URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke}
})
