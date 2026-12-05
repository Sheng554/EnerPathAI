import {create} from 'zustand';
import {createJSONStorage,persist} from 'zustand/middleware';
import {registerReset,safeStorage} from '@/stores/reset';
import type {ReportDTO,TemplateId} from '@/services/p04/reports';
export interface ReportRecord{id:string;projectId:string;sourceId:string;template:TemplateId;recipient:string;createdAt:string;format:string;fingerprint:string}
export function fingerprint(dto:ReportDTO){let h=2166136261;for(const ch of JSON.stringify(dto)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16);}
export const useReportHistory=create<{records:ReportRecord[];record:(dto:ReportDTO,format:string)=>void}>()(persist((set,get)=>({records:[],record:(dto,format)=>set({records:[{id:`DEMO-REPORT-${get().records.length+1}`,projectId:dto.projectId,sourceId:dto.sourceId,template:dto.template,recipient:dto.recipient,createdAt:new Date().toISOString(),format,fingerprint:fingerprint(dto)},...get().records]})}),{name:'enerpath:p04:report-history:v1',version:1,storage:createJSONStorage(()=>safeStorage)}));
registerReset('p04:reports',()=>useReportHistory.setState({records:[]}));
