"use client";

import Image from "next/image";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {nissettoneCampaignMedia} from "@/data/nissettone";

const SESSION_KEY="nis:nissettone-2026:welcome";
const VIDEO_EVENT="nis:home-video-play";

type Props={unitPriceCents:number;available:number|null;productStatus:string|null};

function price(value:number){return new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR",minimumFractionDigits:0}).format(value/100);}

export default function NissettoneCampaignHome({unitPriceCents,available,productStatus}:Props){
  const [ready,setReady]=useState(false);
  const [takeoverOpen,setTakeoverOpen]=useState(false);
  const [reducedMotion,setReducedMotion]=useState(false);
  const [takeoverMuted,setTakeoverMuted]=useState(true);
  const [homeMuted,setHomeMuted]=useState(true);
  const takeoverVideo=useRef<HTMLVideoElement>(null);
  const homeVideo=useRef<HTMLVideoElement>(null);
  const homeVideoFrame=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setReducedMotion(media.matches);
    update();media.addEventListener("change",update);
    return ()=>media.removeEventListener("change",update);
  },[]);

  useEffect(()=>{
    let show=true;
    try{show=sessionStorage.getItem(SESSION_KEY)!=="seen";if(show)sessionStorage.setItem(SESSION_KEY,"seen");}catch{}
    setTakeoverOpen(show);setReady(true);
  },[]);

  useEffect(()=>{
    if(!takeoverOpen)return;
    const previous=document.body.style.overflow;
    const video=takeoverVideo.current;
    document.body.style.overflow="hidden";
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setTakeoverOpen(false);};
    window.addEventListener("keydown",onKey);
    if(!reducedMotion){window.dispatchEvent(new CustomEvent(VIDEO_EVENT,{detail:"takeover"}));void video?.play().catch(()=>{});}
    return ()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKey);video?.pause();};
  },[reducedMotion,takeoverOpen]);

  useEffect(()=>{
    const frame=homeVideoFrame.current;const video=homeVideo.current;
    if(!ready||takeoverOpen||reducedMotion||!frame||!video){video?.pause();return;}
    const observer=new IntersectionObserver(([entry])=>{if(entry?.isIntersecting){window.dispatchEvent(new CustomEvent(VIDEO_EVENT,{detail:"nissettone"}));void video.play().catch(()=>{});}else video.pause();},{threshold:.42});
    observer.observe(frame);return ()=>observer.disconnect();
  },[ready,reducedMotion,takeoverOpen]);

  useEffect(()=>{
    const pauseOther=(event:Event)=>{if((event as CustomEvent<string>).detail!=="nissettone")homeVideo.current?.pause();};
    window.addEventListener(VIDEO_EVENT,pauseOther);
    return ()=>window.removeEventListener(VIDEO_EVENT,pauseOther);
  },[]);

  const closeTakeover=useCallback(()=>setTakeoverOpen(false),[]);
  const toggleSound=(target:"takeover"|"home")=>{
    const video=target==="takeover"?takeoverVideo.current:homeVideo.current;
    if(!video)return;
    const next=!video.muted;video.muted=next;
    if(target==="takeover")setTakeoverMuted(next);else setHomeMuted(next);
    if(video.paused){window.dispatchEvent(new CustomEvent(VIDEO_EVENT,{detail:target}));void video.play().catch(()=>{});}
  };
  const stockLabel=productStatus==="SOLD_OUT"||available===0?"Disponibilità esaurita":available===null?"Disponibilità in aggiornamento":`Disponibilità attuale: ${available} pezzi`;

  return <>
    {ready&&takeoverOpen&&<div className="nissettone-takeover" role="dialog" aria-modal="true" aria-labelledby="nissettone-welcome-title">
      <div className="nissettone-takeover-panel">
        <button type="button" className="nissettone-takeover-close" onClick={closeTakeover} aria-label="Chiudi la promozione NISSETTONE">×</button>
        <div className="nissettone-takeover-media">
          <video ref={takeoverVideo} muted={takeoverMuted} playsInline loop preload="metadata" poster={nissettoneCampaignMedia.poster} aria-label="Video ufficiale NISSETTONE 2026">
            <source src={nissettoneCampaignMedia.video} type="video/mp4"/>
          </video>
          <button type="button" className="nissettone-sound-control" onClick={()=>toggleSound("takeover")} aria-pressed={!takeoverMuted}>{takeoverMuted?"ATTIVA AUDIO":"DISATTIVA AUDIO"}</button>
        </div>
        <div className="nissettone-takeover-copy">
          <Image src="/logo/nis-logo-square.png" width={150} height={150} alt="Nazionale Italiana Sanitari" priority/>
          <span>NATALE SOLIDALE 2026</span>
          <h2 id="nissettone-welcome-title">NISSETTONE <strong>2026</strong></h2>
          <p className="nissettone-takeover-claim">Un regalo che fa bene.</p>
          <p>Il panettone artigianale NIS che sostiene progetti concreti dedicati alla salute, alla cura e all’inclusione.</p>
          <div className="nissettone-takeover-price"><strong>{price(unitPriceCents)}</strong><span>per NISSETTONE</span></div>
          <Link href="/nissettone" className="btn nissettone-campaign-primary" onClick={closeTakeover}>ACQUISTA IL NISSETTONE</Link>
          <button type="button" className="nissettone-enter-site" onClick={closeTakeover}>ENTRA NEL SITO NIS</button>
        </div>
      </div>
    </div>}

    <section className="nissettone-home-feature" aria-labelledby="campaign-home-title"><div className="shell nissettone-home-feature-grid">
      <div className="nissettone-home-video" ref={homeVideoFrame}>
        <video ref={homeVideo} muted={homeMuted} playsInline loop preload="metadata" poster={nissettoneCampaignMedia.poster} aria-label="Spot ufficiale NISSETTONE 2026">
          {ready&&!takeoverOpen&&<source src={nissettoneCampaignMedia.video} type="video/mp4"/>}
        </video>
        <button type="button" className="nissettone-sound-control" onClick={()=>toggleSound("home")} aria-pressed={!homeMuted}>{homeMuted?"ATTIVA AUDIO":"DISATTIVA AUDIO"}</button>
      </div>
      <div className="nissettone-home-copy">
        <span>NATALE SOLIDALE 2026</span>
        <h2 id="campaign-home-title">NISSETTONE 2026</h2>
        <h3>Un regalo che fa bene.</h3>
        <p>Il panettone artigianale NIS trasforma un dono di Natale in un sostegno concreto ai progetti dedicati alla salute, alla cura e all’inclusione.</p>
        <div className="nissettone-home-commerce"><strong>{price(unitPriceCents)}</strong><div><span>per NISSETTONE</span><small>{stockLabel}</small></div></div>
        <Link href="/nissettone" className="btn nissettone-campaign-primary">ACQUISTA IL NISSETTONE</Link>
      </div>
    </div></section>
  </>;
}
