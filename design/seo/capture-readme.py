"""Capture current public and isolated fixture screens for README. No actual account or writes."""
import pathlib,sys,json
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[2]
base='https://sigub.kr';version=json.loads((root/'package.json').read_text())['version'];out=root/'docs/screenshots';out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 def ctx(w,h,theme='light'):
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,color_scheme=theme,service_workers='block',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());return c
 def shot(q,name):
  q.evaluate('document.fonts.ready');q.wait_for_timeout(180);q.screenshot(path=str(out/(name+'.png')),animations='disabled');print(name,flush=True)
 def go(q,route,selector):
  q.goto(base+'/demo/#/'+route);q.locator(selector).first.wait_for();expect(q.locator('.v02-nav')).to_be_visible()
 c=ctx(1440,1000);q=c.new_page();assert q.request.get(base+'/version.json').json()['version']==version
 go(q,'calendar','.v02-grid');shot(q,'desktop-calendar')
 go(q,'analytics','.analytics-visuals');q.get_by_role('button',name='수입 분석',exact=True).click();expect(q.locator('.visual-chart-pair figure')).to_have_count(2);shot(q,'desktop-analytics-income');q.get_by_role('button',name='근무 패턴',exact=True).click();shot(q,'desktop-analytics-pattern');q.get_by_role('button',name='근무 기록 공유').click();d=q.get_by_role('dialog',name='나의 근무 기록 공유');expect(d.get_by_role('button',name='이미지 저장')).to_be_enabled();shot(q,'desktop-share');d.get_by_role('button',name='닫기').click()
 go(q,'tools/hourly-pay','#calculator');shot(q,'desktop-calculator');q.goto(base+'/rights/rest-time-001/');q.locator('.rights-reading-page>article').wait_for();shot(q,'desktop-rights');q.goto(base+'/');q.locator('h1').first.wait_for();shot(q,'desktop-intro');c.close()
 c=ctx(1440,1000,'dark');q=c.new_page();go(q,'analytics','.analytics-visuals');q.get_by_role('button',name='수입 분석',exact=True).click();shot(q,'desktop-analytics-dark');c.close()
 c=ctx(390,844);q=c.new_page();go(q,'calendar','.v02-grid');expect(q.get_by_role('navigation',name='주 메뉴').get_by_role('button')).to_have_count(5);shot(q,'mobile-calendar');go(q,'payroll','.ledger-report-summary');shot(q,'mobile-payroll');go(q,'analytics','.analytics-visuals');shot(q,'mobile-analytics');go(q,'calendar','.v02-grid');q.get_by_role('button',name='내 계정 및 관리').click();expect(q.locator('.sigub-app-version')).to_contain_text(version);shot(q,'mobile-version');c.close();b.close()
 b=p.webkit.launch(headless=True);c=b.new_context(viewport={'width':375,'height':667},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block',reduced_motion='reduce',color_scheme='light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();go(q,'tools/hourly-pay','#calculator');a,z=[q.locator(i).bounding_box() for i in ['#start','#end']];assert a['x']+a['width']+4<=z['x'];shot(q,'mobile-calculator-se2');c.close();b.close()
print('Captured current production',version,flush=True)
