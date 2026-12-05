import {useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {FileText} from 'lucide-react';
import {Card,CardBody,CardHeader} from '@/components/ui/Card';
import {Badge} from '@/components/ui/Badge';
import {EmptyState} from '@/components/feedback/States';
import {reportSources,reportTemplates,makeReport,type TemplateId} from '@/services/p04/reports';
import {ReportExport} from './ReportExport';
import {ReportCharts} from './ReportCharts';
import {useP04,Header,inputClass,num} from './ui';
export default function ReportsPage(){
 const w=useP04(),[params,setParams]=useSearchParams(),[template,setTemplate]=useState<TemplateId>('BRIEF');
 const sources=reportSources(w.project.id,w.role),sourceId=params.get('snapshot')??sources[0]?.id??'';
 let dto,error='';try{dto=makeReport(w.project.id,sourceId,template,w.role);}catch(e){error=(e as Error).message;}
 return <div className="space-y-5"><Header w={w} title="Report Centre" description=""/><div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]"><Card className="no-print"><CardHeader title="Report template"/><CardBody><nav className="space-y-1" aria-label="Report templates">{reportTemplates.map(t=><button key={t.id} type="button" onClick={()=>setTemplate(t.id)} aria-current={template===t.id?'true':undefined} className={`flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm ${template===t.id?'bg-accent-soft font-semibold text-accent-strong':'hover:bg-surface-sunken'}`}><FileText size={15}/>{t.title}</button>)}</nav></CardBody></Card><div className="space-y-4"><label className="no-print block text-sm font-medium">Exact source version<select value={sourceId} className={`${inputClass} mt-2`} onChange={e=>setParams(p=>{p.set('snapshot',e.target.value);return p;})}>{!sources.some(s=>s.id===sourceId)&&<option value={sourceId}>{sourceId||'No version'}</option>}{sources.map(s=><option key={s.id} value={s.id}>{s.id} · {s.scenarioId} r{s.revision}</option>)}</select></label>{!dto?<EmptyState title="Report unavailable" body={error}/>:<Card><CardHeader title={dto.title} subtitle={`${dto.projectId} · ${dto.scenarioId} · ${dto.sourceId}`} actions={<ReportExport dto={dto}/>}/><CardBody><div className="mb-5 flex flex-wrap gap-2"><Badge>{dto.status}</Badge><Badge>{dto.recipient}</Badge></div><dl className="divide-y divide-border">{Object.entries(dto.fields).map(([label,value])=><div className="grid gap-2 py-3 text-sm sm:grid-cols-[1.2fr_1fr]" key={label}><dt className="text-muted">{label}</dt><dd className="font-medium">{typeof value==='number'?num(value,2):value??'N/A'}</dd></div>)}</dl><ReportCharts dto={dto}/><details className="mt-5"><summary className="cursor-pointer text-sm">Versions, assumptions & limitations</summary><p className="mt-3 text-xs text-muted">{dto.calculationVersion} · {dto.assumptionSet} · {dto.policyVersions.join(', ')} · {dto.tariffVersion} · data {dto.dataDate}</p><ul className="mt-3 space-y-2 text-xs text-muted">{dto.limitations.map(l=><li key={l}>{l}</li>)}</ul></details></CardBody></Card>}</div></div></div>;
}
