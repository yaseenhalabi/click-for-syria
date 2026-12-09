"""Execute the original/proposed SQL over intercepted build payloads.
SQLite adapters cover HogQL JSON access and scalar/aggregate names; this is not a live PostHog test.
"""
import copy
import hashlib
import json
import re
import sqlite3
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
NOW='2026-12-10T12:00:00.000Z'
class Unique:
    def __init__(self): self.values=set()
    def step(self,value):
        if value is not None: self.values.add(value)
    def finalize(self): return len(self.values)
class ArgMax:
    def __init__(self): self.value=None; self.key=None
    def step(self,value,key):
        if self.key is None or key>=self.key: self.value=value; self.key=key
    def finalize(self): return self.value

def query(sql, records):
    db=sqlite3.connect(':memory:')
    db.create_function('now',0,lambda:NOW)
    db.create_function('toString',1,lambda x: str(x) if x is not None else None)
    db.create_function('toInt',1,lambda x: int(x) if x is not None else None)
    db.create_function('toDate',1,lambda x:x[:10])
    db.create_function('notEmpty',1,lambda x:bool(x))
    db.create_function('isNotNull',1,lambda x:x is not None)
    db.create_aggregate('uniqExact',1,Unique)
    db.create_aggregate('argMax',2,ArgMax)
    db.execute('CREATE TABLE events(uuid TEXT, distinct_id TEXT, event TEXT, timestamp TEXT, properties TEXT)')
    db.executemany('INSERT INTO events VALUES(?,?,?,?,?)',[(e['uuid'],e['distinct_id'],e['event'],e['timestamp'],json.dumps(e['properties'])) for e in records])
    sql=sql.replace('now() - INTERVAL 30 DAY', "strftime('%Y-%m-%dT%H:%M:%fZ', now(), '-30 days')")
    sql=re.sub(r"properties\['([^']+)'\]",lambda m:"json_extract(properties, '$.\""+m[1]+"\"')",sql)
    sql=re.sub(r'properties\.([a-zA-Z_$][a-zA-Z_0-9$]*)',lambda m:"json_extract(properties, '$.\""+m[1]+"\"')",sql)
    result=db.execute(sql).fetchone()
    return tuple(0 if x is None else x for x in result[:4])

pilot=json.loads((ROOT/'test-results/public-stats-pilot.json').read_text())
qa=json.loads((ROOT/'test-results/public-stats-qa.json').read_text())
original=(ROOT/'tests/fixtures/public-stats.website.sql').read_text()
proposed=(ROOT/'docs/public-stats-schema2.sql').read_text()
# The real schema-2 worker emits one summary with four qualifying actions, plus one pilot rating.
assert query(original,pilot)==(0,0,1,1),query(original,pilot)
assert query(proposed,pilot)==(1,4,1,1),query(proposed,pilot)
assert query(proposed,pilot*3+qa*3)==(1,4,1,1),'Retries and QA must not change public totals'
# Unknown 1.4.4/1.4.7 environments are never inferred from release or consent metadata.
legacy={'uuid':'legacy','distinct_id':'legacy-installation','event':'message_copied','timestamp':'2026-12-08T13:00:00.000Z','properties':{'app':'click-for-syria','extension_version':'1.4.7','consent_version':'old','consent_at':'2026-12-08'}}
assert query(proposed,pilot+[legacy])==(1,4,1,1)
legacy['properties']['environment']='pilot'
assert query(original,[legacy,legacy])==(1,1,0,0)
assert query(proposed,pilot+[legacy,legacy])==(2,5,1,1)
# Future releases with the same schema work. Unknown schema, invalid metadata and non-actions do not.
summary=next(e for e in pilot if e['event']=='daily_summary')
future=copy.deepcopy(summary); future['uuid']='future'; future['properties']['extension_version']='1.5.2'
assert query(proposed,pilot+[future])==(1,8,1,1)
for field,value in [('measurement_schema',3),('environment',None),('environment','invalid'),('app','another-app'),('consent_at',None),('count_message_copied',-1)]:
    bad=copy.deepcopy(summary); bad['uuid']='bad'; bad['properties'][field]=value
    assert query(proposed,pilot+[bad])==(1,4,1,1),(field,value)
missing=copy.deepcopy(pilot); [e['properties'].pop('environment',None) for e in missing]
assert query(proposed,missing)==(0,0,0,0)
print('PASS original query mismatch reproduced; proposed SQL counts 1 installation / 4 actions / 1 helpful response, with UUID/submission dedup, QA/unknown exclusions and compatible future releases.')
print('Website query snapshot SHA-256:',hashlib.sha256(original.encode()).hexdigest())

fast=json.loads((ROOT/'test-results/public-stats-fast-pilot.json').read_text())
sql=(ROOT/'docs/public-stats-schema3.sql').read_text()
assert query(sql,fast)==(1,4,1,1)
assert query(sql,fast*3+qa*3)==(1,4,1,1)
assert query(sql,pilot+fast)==(2,8,2,2)
current=copy.deepcopy(next(e for e in fast if e['event']=='action_summary'))
current['uuid']='current'; current['timestamp']=NOW[:10]+'T00:00:00.000Z'
current['properties']['observation_date']=NOW[:10]
assert query(sql,[current,current])==(1,4,0,0)
second=copy.deepcopy(current); second['uuid']='second'
assert query(sql,[current,second,current,second])==(1,8,0,0)
for field,value in [('measurement_schema',4),('consent_version','2026-12-08.2'),('environment','qa'),('count_message_copied',-1),('observation_date','2099-01-01')]:
 bad=copy.deepcopy(current); bad['properties'][field]=value
 assert query(sql,[bad])==(0,0,0,0),(field,value)
print('PASS schema-3 current-day batches, disjoint batch totals, retries, mixed historical data and invalid/QA exclusions.')
