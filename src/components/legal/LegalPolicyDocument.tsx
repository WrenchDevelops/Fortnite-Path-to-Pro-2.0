import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { siteAsset } from '../../lib/site-assets';
import './legal-document.css';

type Block = { kind: 'paragraph' | 'list' | 'subheading'; text?: string; items?: string[] };
type Section = { title: string; blocks: Block[] };
function parsePolicy(markdown: string) {
  const sections: Section[] = [];
  const intro: Block[] = [];
  let updated = '';
  let section: Section | undefined;
  let paragraph: string[] = [];
  let items: string[] = [];
  const flush = () => {
    const target = section?.blocks ?? intro;
    if (paragraph.length) target.push({ kind: 'paragraph', text: paragraph.join(' ') });
    if (items.length) target.push({ kind: 'list', items: [...items] });
    paragraph = [];
    items = [];
  };
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const date = line.match(/^\*\*Last updated:\s*(.*?)\*\*$/i);
    if (date) { updated = date[1]; continue; }
    if (line.startsWith('# ')) continue;
    if (line.startsWith('## ')) {
      flush();
      section = { title: line.slice(3).trim(), blocks: [] };
      sections.push(section);
      continue;
    }
    if (line.startsWith('### ')) {
      flush();
      (section?.blocks ?? intro).push({ kind: 'subheading', text: line.slice(4).trim() });
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      if (paragraph.length) flush();
      items.push(line.replace(/^[-*]\s+/, ''));
      continue;
    }
    if (items.length) flush();
    paragraph.push(line);
  }
  flush();
  return { updated, intro, sections };
}

function inline(text: string): ReactNode[] {
  const pieces = text.split(/(\*\*.*?\*\*|\[[^\]]+\]\([^)]+\))/g);
  return pieces.map((piece, i) => {
    const strong = piece.match(/^\*\*(.*?)\*\*$/);
    if (strong) return <strong key={i}>{strong[1]}</strong>;
    const link = piece.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = link[2];
      return href.startsWith('https://') || href.startsWith('mailto:') ? <a key={i} href={href}>{link[1]}</a> : link[1];
    }
    return piece;
  });
}

function renderBlock(block: Block, key: number) {
  if (block.kind === 'subheading') return <h3 key={key}>{inline(block.text ?? '')}</h3>;
  if (block.kind === 'list') return <ul key={key}>{block.items?.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>;
  return <p key={key}>{inline(block.text ?? '')}</p>;
}

export function LegalPolicyDocument({ title, markdown }: { title: string; markdown: string }) {
  const { updated, intro, sections } = parsePolicy(markdown);
  return <main className="legal-page">
    <header className="legal-topbar"><Link href="/discover" className="legal-back"><ArrowLeft aria-hidden="true" size={20}/><span>Back to Discover</span></Link><span className="legal-wordmark"><Image src={siteAsset('/assets/path-to-pro-logo.png')} alt="" width={28} height={28} priority/><span>Fortnite Path To Pro</span></span></header>
    <div className="legal-layout"><article className="legal-document"><p className="legal-updated">Last updated {updated}</p><h1>{title}</h1>{intro.map(renderBlock)}{sections.map((s,i)=><section className="legal-section" id={`section-${i}`} key={s.title}><h2>{s.title}</h2>{s.blocks.map(renderBlock)}</section>)}</article>
      <aside className="legal-index" aria-label="Page sections"><button className="legal-index__trigger" type="button" aria-label="Show page sections"><span aria-hidden="true"/></button><div className="legal-index__panel"><div className="legal-index__heading">On this page</div><nav>{sections.map((s,i)=><a href={`#section-${i}`} key={s.title}>{s.title}</a>)}</nav></div></aside>
    </div>
  </main>;
}
