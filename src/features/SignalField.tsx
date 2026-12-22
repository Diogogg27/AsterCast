import {useEffect, useRef} from "react";

type Props = {speed:number; animate:boolean; mode:string; accent:string};

export function SignalField({animate,mode,accent,speed}:Props) {
  const rate=useRef(speed);
  useEffect(()=>{rate.current=speed},[speed]);
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!;
    let cancelled=false;
    let dispose=()=>{};
    async function setup(){
      const T=await import("three");
      if(cancelled) return;
      const context=canvas.getContext("webgl2",{alpha:true,antialias:true});
      if(!context) return;
      const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.12;
      const scene=new T.Scene();
      // Work in design pixels at the front of the field.
      const camera=new T.PerspectiveCamera(38,758/270,1,1800);
      camera.position.z=135/Math.tan(19*Math.PI/180);
      const light=new T.DirectionalLight(0xffffff,2);
      light.position.set(-2,3,4);
      scene.add(light,new T.AmbientLight(0xffffff,1.15));
      const columns=191, rows=15;
      const geometry=new T.BoxGeometry(1,1,1);
      const material=new T.MeshStandardMaterial({roughness:.4,metalness:.2});
      const rods=new T.InstancedMesh(geometry,material,columns*rows);
      rods.frustumCulled=false;
      rods.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(rods);
      const left=new T.Color(mode==="theme"?accent:mode==="phosphor"?"#52ff94":"#8b7cff");
      const right=new T.Color(mode==="theme"?"#eeeeff":mode==="phosphor"?"#36efd6":"#35d6f5");
      const color=new T.Color(),matrix=new T.Matrix4();
      for(let j=0;j<rows;j++) for(let i=0;i<columns;i++){
        const mix=i/(columns-1);
        color.copy(left).lerp(right,(mode==="theme"?.26:1)*mix**2);
        rods.setColorAt(j*columns+i,color.multiplyScalar(.012+1.25*Math.exp(-j*.36)));
      }
      let frame=0, last=-100, time=0, x=0,y=0,tx=0,ty=0;
      function draw(now:number){
        if(animate) frame=requestAnimationFrame(draw);
        if(now-last<33) return;
        time+=Math.min(60,now-last)*.001*rate.current/100;
        last=now;
        x+=(tx-x)*.07;
        y+=(ty-y)*.07;
        const t=time*.53;
        for(let j=0;j<rows;j++){
          const scale=1+j*9/camera.position.z;
          for(let i=0;i<columns;i++){
            const u=i*4-380;
            const ridge=Math.exp(-(((u-12+x)/33)**2))+.65*Math.pow(u/380,12);
            const phase=u*.022+t+j*.25+x*.02;
            const height=(4+ridge*(31+7*Math.sin(t+y*.1)))*(1+.44*Math.sin(phase)+.22*Math.sin(phase*2.2-t));
            const base=-68+1.55*j+4*Math.sin(phase*.73)+y;
            const h=1.5+height*(.14+.16*(1+Math.sin(phase+j*.1)));
            matrix.makeScale(1.25*scale,h*scale,1);
            matrix.setPosition((u+x*j*.08)*scale,(base+height*.52+h*.5)*scale,-9*j);
            rods.setMatrixAt(j*columns+i,matrix);
          }
        }
        rods.instanceMatrix.needsUpdate=true;
        renderer.render(scene,camera);
        if(!canvas.dataset.ready) canvas.dataset.ready="true";
      }
      function move(e:PointerEvent){
        const r=canvas.getBoundingClientRect();
        tx=((e.clientX-r.left)/r.width-.5)*12;
        ty=(.5-(e.clientY-r.top)/(2*r.height))*6;
      }
      function reset(){tx=ty=0}
      function resume(){
        cancelAnimationFrame(frame);
        if(!document.hidden && !context!.isContextLost()) draw(performance.now());
      }
      function lost(){cancelAnimationFrame(frame);delete canvas.dataset.ready}
      if(animate){
        window.addEventListener("pointermove",move);
        window.addEventListener("blur",reset);
      }
      document.addEventListener("visibilitychange",resume);
      canvas.addEventListener("webglcontextlost",lost);
      canvas.addEventListener("webglcontextrestored",resume);
      dispose=()=>{
        lost();
        window.removeEventListener("pointermove",move);
        window.removeEventListener("blur",reset);
        document.removeEventListener("visibilitychange",resume);
        canvas.removeEventListener("webglcontextlost",lost);
        canvas.removeEventListener("webglcontextrestored",resume);
        rods.dispose(); geometry.dispose(); material.dispose(); renderer.dispose();
      };
      resume();
    }
    void setup().catch(()=>dispose());
    return ()=>{cancelled=true;dispose()};
  },[animate,mode,accent]);
  return <div className="signal-field" aria-hidden="true"><canvas ref={ref}/></div>;
}
