import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft } from 'lucide-react';
import { siteAsset } from '../../lib/site-assets';
import './legal-document.css';

export type LegalSection = { title: string; paragraphs: string[]; items?: string[] };
export function LegalDocument({ title, updated, intro, sections }: { title: string; updated: string; intro?: string; sections: LegalSection[] }) {
  return <main className="legal-page">
    <header className="legal-topbar"><Link href="/discover" className="legal-back"><ArrowLeft aria-hidden="true" size={20}/><span>Back to Discover</span></Link><span className="legal-wordmark"><Image src={siteAsset('/assets/path-to-pro-logo.png')} alt="" width={28} height={28} priority/><span>Fortnite Path To Pro</span></span></header>
    <div className="legal-layout">
      <article className="legal-document"><p className="legal-updated">Last updated {updated}</p><h1>{title}</h1>{intro && <p className="legal-lead">{intro}</p>}
        {sections.map((section, i) => <section className="legal-section" id={`section-${i}`} key={section.title}><h2>{section.title}</h2>{section.paragraphs.map((p, j) => <p key={j}>{p}</p>)}{section.items?.length ? <ul>{section.items.map(item=><li key={item}>{item}</li>)}</ul> : null}</section>)}
      </article>
      <aside className="legal-index" aria-label="Page sections">
        <button className="legal-index__trigger" type="button" aria-label="Show page sections"><span aria-hidden="true"/></button>
        <div className="legal-index__panel"><div className="legal-index__heading">On this page</div><nav>{sections.map((s,i)=><a href={`#section-${i}`} key={s.title}>{s.title}</a>)}</nav></div>
      </aside>
    </div>
  </main>;
}
