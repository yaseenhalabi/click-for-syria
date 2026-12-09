#!/usr/bin/env python3
"""Print read-only HogQL fixtures; never sends or saves analytics events."""
import json
import re
from pathlib import Path
queries = json.loads((Path(__file__).resolve().parents[1] / 'docs/posthog-insights.json').read_text())

def row(identity, attempt=1, mode='independent', action=1, reviewed=1, help='none', outcome='finished', revision=1, release='1.5.0', schema=2, environment='pilot'):
    values = dict(distinct_id=identity, p_task_id=f'{identity}-{attempt}', p_attempt=attempt, p_mode=mode,
                  p_action=action, p_reviewed=reviewed, p_help=help, p_outcome=outcome, p_revision=revision,
                  p_extension_version=release, p_measurement_schema=schema, p_environment=environment,
                  p_lib='click-for-syria', p_consent_version='test-consent', p_consent_at='2026-12-08',
                  p_task_definition='prepare-action-1', event='pilot_task')
    def literal(v):
        return str(v) if isinstance(v, int) else "'" + v.replace("'", "''") + "'"
    return 'SELECT ' + ', '.join(literal(v) + ' AS ' + k for k, v in values.items()) + ', now() AS timestamp'

rows=[]
for i in range(4):
    rows += [row(f'fixture{i}', action=0, reviewed=0, help='unknown', outcome='active', revision=0),
             row(f'fixture{i}', release='1.5.1' if i == 3 else '1.5.0')]
rows += [row('unknown', action=0, reviewed=0, help='unknown', outcome='active'), row('guided', mode='guided'),
         row('fixture0', attempt=2), row('qa', environment='qa'), row('incompatible', release='1.6.0', schema=3)]
for insight in queries:
    if insight['id'] not in ('X4BNUUQj','rE91ttRi'): continue
    sql = insight['sql'].replace('FROM events', 'FROM (' + ' UNION ALL '.join(rows) + ')')
    sql = re.sub(r'properties\.([a-z_]+)', r'p_\1', sql.replace('properties.$lib','p_lib'))
    print('-- ' + insight['title'])
    print(sql + ';\n')

    if insight['id'] == 'X4BNUUQj':
        print('-- Small sample: 4/4 must still say insufficient evidence.')
        print(sql.replace("WHERE event = 'pilot_task'", "WHERE distinct_id != 'unknown' AND event = 'pilot_task'") + ';\n')
