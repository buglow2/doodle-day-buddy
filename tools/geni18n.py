import json,re,sys
t=open('i18n-table.txt',encoding='utf-8').read()
rows=t.split('ROWS = r"""')[1].split('"""')[0].strip('\n').split('\n')
L=['en','ja','zh','zh-TW','de','es']; D={}
for r in rows:
    if not r.strip(): continue
    p=r.split('|'); assert len(p)==7,(r,len(p)); D[p[0]]=p[1:]
keys=sorted(D)
T={l:[D[k][i] for k in keys] for i,l in enumerate(L)}
kl='const KEYS = '+json.dumps(keys,ensure_ascii=False,separators=(', ',': '))+';'
tl='const T = '+json.dumps(T,ensure_ascii=False,separators=(', ',': '))+';'
s=open('src/i18n.js',encoding='utf-8').read().split('\n')
oldk=[x for x in s if x.startswith('const KEYS = ')][0]; oldt=[x for x in s if x.startswith('const T = ')][0]
if sys.argv[1:]==['check']: print(oldk==kl, oldt==tl, len(keys)); 
else:
    s=[kl if x.startswith('const KEYS = ') else tl if x.startswith('const T = ') else x for x in s]; open('src/i18n.js','w',encoding='utf-8').write('\n'.join(s)); print('written',len(keys))
