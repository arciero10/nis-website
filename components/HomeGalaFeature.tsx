"use client";

import Image from "next/image";
import Link from "next/link";
import {useEffect,useRef} from "react";
import {galaEventGalleryImages} from "@/data/gala-gallery";
import {galaReel} from "@/data/gala-videos";

const VIDEO_EVENT="nis:home-video-play";

export default function HomeGalaFeature(){
  const videoRef=useRef<HTMLVideoElement>(null);

  useEffect(()=>{
    const pauseOther=(event:Event)=>{if((event as CustomEvent<string>).detail!=="gala")videoRef.current?.pause();};
    window.addEventListener(VIDEO_EVENT,pauseOther);
    return ()=>window.removeEventListener(VIDEO_EVENT,pauseOther);
  },[]);

  return <section className="home-gala-feature" aria-labelledby="home-gala-title"><div className="shell home-gala-grid">
    <div className="home-gala-media">
      <video ref={videoRef} controls playsInline preload="metadata" poster={galaEventGalleryImages[0].src} aria-label={galaReel.title} onPlay={()=>window.dispatchEvent(new CustomEvent(VIDEO_EVENT,{detail:"gala"}))}>
        <source src={galaReel.src} type="video/mp4"/>
      </video>
    </div>
    <div className="home-gala-copy">
      <span>UNA SERATA, UNA COMUNITÀ</span>
      <h2 id="home-gala-title">NIS Gala Charity Night 2026</h2>
      <p>Rivivi la serata che ha riunito professionisti della salute, istituzioni, sportivi, artisti e sostenitori attorno ai progetti della Nazionale Italiana Sanitari.</p>
      <div className="home-gala-actions"><Link href="/eventi/nis-gala-2026" className="btn btn-blue">RIVIVI LA SERATA</Link><Link href="/eventi/nis-gala-2026#gallery" className="home-gala-link">FOTO E VIDEO <span aria-hidden="true">→</span></Link></div>
    </div>
    <Image className="home-gala-accent" src={galaEventGalleryImages[2].src} alt="Momento istituzionale del NIS Gala Charity Night 2026" width={galaEventGalleryImages[2].width} height={galaEventGalleryImages[2].height} sizes="(max-width: 760px) 0px, 180px"/>
  </div></section>;
}
