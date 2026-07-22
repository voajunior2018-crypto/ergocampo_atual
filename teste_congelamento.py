# Prova de não-regressão v36→v37: só as linhas 4.6 e 4.17 podem diferir
import re, sys, subprocess
subprocess.run([sys.executable,'gerar_ref.py','/tmp/novo_v37.html'],check=True)
ref=open('qa/referencia_congelamento.html',encoding='utf-8').read()
novo=open('/tmp/novo_v37.html',encoding='utf-8').read()

def linhas(h):
    h=re.sub(r'\d{2}/\d{2}/\d{4}','__DATA__',h)   # o congelamento protege conteúdo, não o carimbo de data
    return re.findall(r'<tr[^>]*>.*?</tr>',h,re.S)

def rotulo(tr):
    m=re.match(r'<tr[^>]*><td[^>]*>(.*?)</td>',tr,re.S)
    return (m.group(1) if m else '')[:60]

PERMITIDOS=re.compile(r'^(4\.6|4\.17)$')
ref_rows={ }
for tr in linhas(ref): ref_rows.setdefault(rotulo(tr),[]).append(tr)
novo_rows={ }
for tr in linhas(novo): novo_rows.setdefault(rotulo(tr),[]).append(tr)

falhas=[]
todos=set(ref_rows)|set(novo_rows)
for rot in sorted(todos):
    if PERMITIDOS.match(rot.strip()): continue          # diferença autorizada pela OS
    a=ref_rows.get(rot,[]); b=novo_rows.get(rot,[])
    if a!=b: falhas.append(rot or '(linha sem rótulo)')
if falhas:
    print('✗ REGRESSÃO: linhas alteradas fora do escopo autorizado:',falhas); sys.exit(1)
# invariantes de conteúdo (independem de haver diff com a referência)
ok46='Jornada estendida' in ' '.join(novo_rows.get('4.6',[''])) and 'multiplicadores OCRA/NIOSH' not in ' '.join(novo_rows.get('4.6',['']))
ok417='noturno' in ' '.join(novo_rows.get('4.17',[''])).lower()
print('  ✓ linhas fora do escopo autorizado: IDÊNTICAS à referência (%d rótulos comparados)'%(len(todos)))
print(('  ✓' if ok46 else '  ✗')+' invariante 4.6: jornada, sem a falsidade dos multiplicadores')
print(('  ✓' if ok417 else '  ✗')+' invariante 4.17: noturno/turnos como item próprio')
sys.exit(0 if (ok46 and ok417) else 1)
