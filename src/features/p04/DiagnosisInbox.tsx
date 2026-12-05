import type {Observation} from '@/services/p04/canonical';
import {sustainedPairs} from '@/domain/monitoring/p04';
import {Card,CardHeader,CardBody} from '@/components/ui/Card';
import {Badge} from '@/components/ui/Badge';
import {ButtonLink} from '@/components/ui/Button';
import type {Workspace} from './ui';
export function DiagnosisInbox({w,records}:{w:Workspace;records:Observation[]}){
 const pairs=sustainedPairs(records);
 return <Card><CardHeader title="Review inbox" actions={<Badge tone="warning">{pairs.length} sustained review</Badge>}/><CardBody><ul className="divide-y divide-border">{records.map(r=><li className="py-3 first:pt-0" key={r.id}><div className="mb-2 flex items-center justify-between gap-2"><strong className="text-sm">{r.periodStart.slice(0,7)}</strong><Badge tone={r.actualKwh==null?'warning':r.id==='OBS-RAIN'?'neutral':'warning'}>{r.actualKwh==null?'Missing data':r.id==='OBS-RAIN'?'Observe':'Review'}</Badge></div><p className="mb-3 text-sm text-muted">{r.actualKwh==null?'60% coverage; request complete readings.':r.id==='OBS-RAIN'?'Weather may explain most of the gap; verify before action.':pairs.some(p=>p.observationIds[1]===r.id)?'Two consecutive residuals below −10%; inspection review required.':'Inspect if deviation persists into the next comparable month.'}</p><ButtonLink size="sm" to={`${w.base}/monitor/review/DIAG-${r.id}`}>Open diagnosis</ButtonLink></li>)}</ul></CardBody></Card>;
}
