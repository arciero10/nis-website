"use client";

import Image from "next/image";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {nissettoneCampaignMedia,nissettoneSupportedProjects} from "@/data/nissettone";

const SESSION_KEY="nis:nissettone-2026:welcome";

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
    if(!reducedMotion)void video?.play().catch(()=>{});
    return ()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKey);video?.pause();};
  },[reducedMotion,takeoverOpen]);

  useEffect(()=>{
    const frame=homeVideoFrame.current;const video=homeVideo.current;
    if(!ready||takeoverOpen||reducedMotion||!frame||!video){video?.pause();return;}
    const observer=new IntersectionObserver(([entry])=>{if(entry?.isIntersecting)void video.play().catch(()=>{});else video.pause();},{threshold:.42});
    observer.observe(frame);return ()=>observer.disconnect();
  },[ready,reducedMotion,takeoverOpen]);

  const closeTakeover=useCallback(()=>setTakeoverOpen(false),[]);
  const toggleSound=(target:"takeover"|"home")=>{
    const video=target==="takeover"?takeoverVideo.current:homeVideo.current;
    if(!video)return;
    const next=!video.muted;video.muted=next;
    if(target==="takeover")setTakeoverMuted(next);else setHomeMuted(next);
    if(video.paused)void video.play().catch(()=>{});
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

    <section className="nissettone-campaign-hero" aria-labelledby="campaign-home-title">
      <Image src={nissettoneCampaignMedia.poster} fill priority sizes="100vw" alt="Confezioni ufficiali NISSETTONE 2026"/>
      <span className="nissettone-campaign-hero-shade" aria-hidden="true"/>
      <div className="shell nissettone-campaign-hero-copy">
        <p>NATALE SOLIDALE 2026</p>
        <h1 id="campaign-home-title">NISSETTONE <strong>2026</strong></h1>
        <h2>Un regalo che fa bene.</h2>
        <div><b>{price(unitPriceCents)}</b><span>per NISSETTONE</span></div>
        <p className="nissettone-campaign-hero-lead">Un panettone artigianale da condividere. Un gesto concreto per sostenere i progetti della Nazionale Italiana Sanitari.</p>
        <Link href="/nissettone" className="btn nissettone-campaign-primary">ACQUISTA IL NISSETTONE</Link>
      </div>
    </section>

    <section className="nissettone-campaign-video" aria-labelledby="campaign-video-title"><div className="shell">
      <header><span>LO SPOT UFFICIALE</span><h2 id="campaign-video-title">Per ogni fetta, una donazione.</h2><p>Dieci secondi per raccontare un Natale fatto di gusto, cura e solidarietà.</p></header>
      <div className="nissettone-campaign-video-frame" ref={homeVideoFrame}>
        <video ref={homeVideo} muted={homeMuted} playsInline loop preload="metadata" poster={nissettoneCampaignMedia.poster} aria-label="Spot ufficiale NISSETTONE 2026">
          {ready&&!takeoverOpen&&<source src={nissettoneCampaignMedia.video} type="video/mp4"/>}
        </video>
        <button type="button" className="nissettone-sound-control" onClick={()=>toggleSound("home")} aria-pressed={!homeMuted}>{homeMuted?"ATTIVA AUDIO":"DISATTIVA AUDIO"}</button>
      </div>
    </div></section>

    <section className="nissettone-campaign-product" aria-labelledby="campaign-product-title"><div className="shell nissettone-campaign-product-grid">
      <div className="nissettone-campaign-gallery" aria-label="Fotografie ufficiali NISSETTONE 2026">
        {nissettoneCampaignMedia.images.map((image,index)=><figure className={index===0?"is-featured":undefined} key={image.src}><Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes={index===0?"(max-width: 800px) 100vw, 48vw":"(max-width: 800px) 50vw, 24vw"}/></figure>)}
      </div>
      <div className="nissettone-campaign-product-copy"><span>ARTIGIANALE · 1 KG · CIOCCOLATO</span><h2 id="campaign-product-title">Il panettone che ti cura.</h2><p>Realizzato in collaborazione con la Pasticceria Antonini di Roma, il NISSETTONE trasforma un regalo di Natale in un gesto concreto di solidarietà.</p><div className="nissettone-campaign-commerce"><strong>{price(unitPriceCents)}</strong><small>{stockLabel}</small></div><Link href="/nissettone" className="btn nissettone-campaign-primary">VAI ALL&apos;ACQUISTO</Link></div>
    </div></section>

    <section className="nissettone-campaign-purpose" aria-labelledby="campaign-purpose-title"><div className="shell">
      <header><span>UN DOLCE GESTO, TANTE CURE</span><h2 id="campaign-purpose-title">Quattro progetti, un unico gesto.</h2><p>Scegliendo il NISSETTONE sostieni i progetti NIS attualmente in corso.</p></header>
      <div>{nissettoneSupportedProjects.map((project,index)=><article key={project.name}><span>0{index+1}</span><h3>{project.name}</h3><p>{project.description}</p></article>)}</div>
    </div></section>
  </>;
}
