"""Reproducibly import official 2026-03-01 HomeTax workbook (no formula inference)."""
import sys,zipfile,xml.etree.ElementTree as E,hashlib,pathlib,json
src=pathlib.Path(sys.argv[1]);raw=src.read_bytes()
sha=hashlib.sha256(raw).hexdigest()
assert sha=='7b5acca8405fc40ddcc8524db65f067eb5eff267b5a8c2d1b2fde2c129490346',sha
z=zipfile.ZipFile(src);ns={'x':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
ss=[''.join(t.itertext()) for t in E.fromstring(z.read('xl/sharedStrings.xml')).findall('x:si',ns)]
rows=[]
for row in E.fromstring(z.read('xl/worksheets/sheet2.xml')).findall('.//x:sheetData/x:row',ns):
 d={c.attrib['r'].rstrip('0123456789'):ss[int(c.find('x:v',ns).text)] if c.attrib.get('t')=='s' else c.find('x:v',ns).text for c in row.findall('x:c',ns) if c.find('x:v',ns) is not None}
 if not(d.get('A','').isdigit() and d.get('B','').isdigit()):continue
 lo,hi=int(d['A']),int(d['B']);assert lo<hi
 vals=[d[c] for c in 'CDEFGHIJKLM'];assert all(v=='-' or v.isdigit() for v in vals)
 rows.append([lo*1000,hi*1000,*[0 if v=='-' else int(v) for v in vals]])
assert len(rows)==646 and rows[0][:2]==[770000,775000] and rows[-1][1]==10000000
assert all(a[1]==b[0] for a,b in zip(rows,rows[1:]))
assert next(r for r in rows if r[0]==2000000)[2:5]==[19520,14750,6600]
assert next(r for r in rows if r[0]==3000000)[2:5]==[74350,56850,31940]
out=pathlib.Path(__file__).resolve().parents[2]/'src/features/payroll/nts20260301.json'
out.write_text(json.dumps({'source':'https://teht.hometax.go.kr/doc/sf/a/a/근로소득%20간이세액표_2026.03.01.xlsx','sha256':sha,'effective':'2026-03-01','verifiedThrough':'2026-12-31','rows':rows},ensure_ascii=False,separators=(',',':'))+'\n')
print(len(rows),'rows, 11 columns, verified contiguous')
