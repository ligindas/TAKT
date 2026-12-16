"""Rebuild from a clean SearchForCDEK checkout with its npm dependencies installed."""
from pathlib import Path
import tempfile, subprocess, sys, shutil, re
here=Path(__file__).resolve().parent
repo=Path(sys.argv[1]).resolve()
rev='bfecefca885203440f5839eb210e8e629c330fcf'
dest=here.parents[1]/'public/freight'
with tempfile.TemporaryDirectory() as work:
 base=Path(work)
 with subprocess.Popen(['git','-C',repo,'archive',rev,'frontend','web','server/phone.mjs','server/regions.mjs'],stdout=subprocess.PIPE) as archive:
  subprocess.run(['tar','-x','-C',base],stdin=archive.stdout,check=True)
  assert archive.wait()==0
 (base/'node_modules').symlink_to(repo/'node_modules')
 app=base/'frontend/app.jsx'
 src=app.read_text()
 def patch(s,pattern,replacement):
  s,n=re.subn(pattern,replacement,s,count=1,flags=re.M)
  assert n,pattern
  return s
 src=patch(src,'^async function api.*$',"import {api} from './sample.js';")
 shutil.copy(here/'sample.js',app.parent)
 src=patch(src,'^ if\\(auth===false.*$','')
 src=patch(src,'^ <Sheet wide=\\{modal.*$','')
 src=patch(src,' <Shortcuts search=.*$', ' </div>}')
 src=patch(src,r"const tabs=\[\['overview'.*?\];", "const tabs=[['overview','Обзор'],['profile','Компания'],['contacts','Контакты'],['timeline','История'],['deal','Задача и CRM']];")
 src=src.replace("location.hash.slice(1)||'prospecting'","primaryRoutes.find(x=>x[0]===location.hash.slice(1))?.[0]||'prospecting'")
 src=src.replace("['prospecting','mailbox','crm','tasks']","['prospecting','contact-search','crm','tasks']").replace('''<B onClick={()=>setModal('more')} icon={MoreHorizontal}>Ещё</B>''','')
 src=src.replace('onSettings={()=>setModal(\'settings\')}',"""onSettings={()=>setTheme(theme==='light'?'dark':'light')}""")
 src=src.replace('<h1>{title}</h1>', '''<h1>{title}</h1><a className="demo-link" href="https://github.com/DrMogger/SearchForCDEK" target="_blank" rel="noopener" title="Вымышленные данные. Изменения хранятся до перезагрузки.">Демо ↗</a>''')
 app.write_text(src)
 rail=app.parent/'workspace.jsx'
 s=patch(rail.read_text(),r'^(export const primaryRoutes=.*?)\];$',r"\1].filter(([r])=>['prospecting','contact-search','crm','tasks'].includes(r));")
 rail.write_text(s.replace("item('settings','Настройки',Settings2,onSettings)}{item('account','Профиль',User)","item('settings','Сменить тему',Settings2,onSettings)"))
 ai=app.parent/'ai-search.jsx'
 ai.write_text(ai.read_text().replace(',["web","В интернете"]','').replace('Запрос для ИИ','Поиск по демонстрационной базе').replace('В базе компаний','В демобазе'))
 sales=app.parent/'sales.jsx'
 sales.write_text(sales.read_text().replace('Компания, сайт или ИНН','Компания или город'))
 web=base/'web'
 subprocess.run(['node','frontend/build.mjs'],cwd=base,check=True)
 for name in ['favicon.svg','app.js']:shutil.copy(web/name,dest)
 for name in ['style.css','workspace.css']:
  (dest/name).write_text((web/name).read_text().replace('/fonts/','./fonts/'))
 (dest/'fonts').mkdir(exist_ok=True)
 for f in (web/'fonts').iterdir():
  if not f.name.startswith('inter-'):shutil.copy(f,dest/'fonts')
 page=(web/'index.html').read_text().replace('="/','="./').replace('</head>','<link rel="stylesheet" href="./demo.css"></head>')
 (dest/'index.html').write_text(page)
