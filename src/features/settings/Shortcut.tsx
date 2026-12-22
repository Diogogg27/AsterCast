import {useEffect,useState} from "react";

export function Shortcut(){
  const [key,setKey]=useState("");
  const [record,setRecord]=useState(false);
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  useEffect(()=>{
    void window.aster.shortcut().then(current=>{
      setKey(current.key);
      if(!current.active)setNote(current.fallback?"Atalho ocupado. Use Ctrl + Shift + Espaço enquanto tentamos novamente.":"Atalho ocupado. Tentando novamente.");
    });
  },[]);
  async function apply(value:string){
    setRecord(false);
    setBusy(true);
    try {
      if(await window.aster.setShortcut(value)){setKey(value);setNote("");}
      else setNote("Atalho indisponível. Escolha outra combinação.");
    }catch{setNote("Falha ao salvar o atalho.");}
    finally{setBusy(false);}
  }
  return <>
    <div className="choice"><span>Atalho global</span><div>
      <button aria-label="Alterar atalho global" aria-pressed={record} disabled={busy||!key}
        onClick={()=>{setRecord(!record);setNote("");}}
        onBlur={()=>setRecord(false)}
        onKeyDown={event=>{
          if(!record || event.key==="Tab")return;
          event.stopPropagation();event.preventDefault();
          if(event.key==="Escape"){setRecord(false);setNote("");return;}
          if(event.repeat || ["Control","Alt","Shift"].includes(event.key))return;
          const code=event.code.replace(/^(Key|Digit)/,"");
          if(event.metaKey || (!event.altKey&&!event.ctrlKey) || !/^(Space|[A-Z0-9]|F[1-9]|F1[0-2])$/.test(code)){
            setNote("Use Ctrl ou Alt com espaço, letra, número ou F1 a F12.");return;
          }
          void apply([event.ctrlKey&&"Ctrl",event.altKey&&"Alt",event.shiftKey&&"Shift",code].filter(Boolean).join("+"));
        }}>{record?"Pressione as teclas…":key.replace("Space","Espaço").split("+").join(" + ")}</button>
      <button disabled={busy} onClick={()=>void apply("Alt+Space")}>Padrão</button>
    </div></div>
    {note&&<small role="status">{note}</small>}
  </>;
}
