import {useEffect,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
/** Contextual sheet with native modal focus containment and Escape handling. */
export function Drawer({open,onClose,title,children}:{open:boolean;onClose:()=>void;title:string;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null),previous=useRef<HTMLElement|null>(null);
 useEffect(()=>{if(open){previous.current=document.activeElement as HTMLElement;ref.current?.showModal();}else{ref.current?.close();previous.current?.focus();}return()=>{ref.current?.close();};},[open]);
 return createPortal(<dialog ref={ref} onCancel={e=>{e.preventDefault();onClose();}} aria-label={title} className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-xl border-0 border-l border-border bg-surface p-0 text-ink shadow-[var(--shadow-pop)] backdrop:bg-ink/35"><div className="flex h-full flex-col"><div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4"><h2 className="text-lg font-semibold">{title}</h2><button type="button" aria-label="Close details" onClick={onClose} className="rounded-md p-2 hover:bg-surface-sunken"><X size={18}/></button></div><div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">{children}</div></div></dialog>,document.body);
}
