/// <reference types="vite/client" />
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
export type DocumentText={id:string;name:string;text:string};
export type Project={id:string;name:string;files:DocumentText[]};
const key="aster.projects.v1";
export function loadProjects():Project[]{
  const saved=localStorage.getItem(key);
  return saved?JSON.parse(saved):[{id:"home",name:"Pessoal",files:[]}];
}
export function storeProjects(projects:Project[]){
  localStorage.setItem(key,JSON.stringify(projects));
}
export async function readDocuments(){
  const docs:DocumentText[]=[];
  for(const {name,bytes} of await window.aster.assistantFiles()){
    let text="";
    if(/\.pdf$/i.test(name)){
      const pdf=await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc=worker;
      const task=pdf.getDocument({data:new Uint8Array(bytes)});
      try{
        const doc=await task.promise;
        if(doc.numPages>300)throw Error("Máximo de 300 páginas.");
        for(let i=1;i<=doc.numPages;i++){
          const page=await doc.getPage(i);
          const body=(await page.getTextContent()).items.map(part=>"str" in part?part.str+(part.hasEOL?"\n":" "):"").join("").trim();
          if(body)text+="\n[Página "+i+"]\n"+body+"\n";
          page.cleanup();
          if(text.length>80000)break;
        }
      }finally{await task.destroy();}
    }else text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
    if(!text.trim() || text.includes("\0"))throw Error("Sem texto legível. PDFs digitalizados precisam de OCR.");
    if(text.length>80000)throw Error("Máximo de 80 mil caracteres por arquivo.");
    docs.push({id:crypto.randomUUID(),name,text:text.trim()});
  }
  return docs;
}
