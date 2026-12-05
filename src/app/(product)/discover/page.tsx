import type { Metadata } from 'next';

import { ArrowRight, ChevronDown } from 'lucide-react';


import { Button } from '../../../components/ui/Button';

import { siteAsset } from '../../../lib/site-assets';

import { AchievementGallery } from './AchievementGallery';

import { CoachedPlayers } from './CoachedPlayers';

import { DiscoverBar } from './DiscoverBar';

import { DiscoverySearch } from './DiscoverySearch';

import { DiscoveryTrailer } from './DiscoveryTrailer';

import { TrioWorkflow } from './TrioWorkflow';

import { Vouches } from './Vouches';

import { coachedPlayers, introduction, masterclassQuestions } from './discovery-content';

import { MasterclassProgression } from './MasterclassProgression';

import './discover.css';



const coachedAchievements = ['3x 2nd FNCS', '4x Duo FNCS Winner', '11th Duo FNCS', '3rd Trio FNCS'];



export const metadata: Metadata = {

  title: 'Discovery',

  description: 'Find your competitive Fortnite teammates, explore Path to Pro masterclasses, and learn with Deckzee.',

};



export default function DiscoveryPage() {

  return (

    <section className="app-page-frame discover" aria-labelledby="discover-title">

      <div className="discover__scroll">

        <div className="discover__atmosphere" aria-hidden="true">

          <img className="discover__atmosphere-image" src={siteAsset('/assets/discover-page-background.jpg')} alt="" />

          <div className="discover__atmosphere-fade" />

        </div>

        <DiscoverBar />

        <div className="discover__content">

          <section className="discover-hero" aria-labelledby="hero-title">

            <h2 id="hero-title">Your path to pro starts here.</h2>

            <p>Learn from the best. Compete with the right people.</p>

            <DiscoverySearch />

          </section>



          <section className="discover-trailer" aria-label="Official masterclass trailer">

            <DiscoveryTrailer />

          </section>



          <section className="discover-coached" aria-labelledby="discover-coached-title">

            <h2 id="discover-coached-title">Coached by Deckzee.</h2>

            <CoachedPlayers players={coachedPlayers} achievements={coachedAchievements} />

          </section>



          <section id="masterclass-progression" className="discover-chapter" aria-labelledby="discover-progression-title" tabIndex={-1}>

            <div className="discover-chapter__heading">

              <h2 id="discover-progression-title">Masterclass progression</h2>

            </div>

            <MasterclassProgression />

          </section>



          <TrioWorkflow />



          <div className="discover-showcase discover-chapter">

            <section className="creator-intro" aria-labelledby="discover-intro-title">

              <div className="creator-intro__portrait">

                <img src={siteAsset('/pfps/deckzee.png')} alt="Deckzee" width={1080} height={1080} />

              </div>

              <div className="creator-intro__copy">

                <h2 id="discover-intro-title">Why I built Path to Pro</h2>

                {introduction.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}

                <ul className="creator-intro__stats" aria-label="Deckzee’s competitive credentials">
                  <li><strong>$50,000+</strong><span>career earnings</span></li>
                  <li><strong>Top 50</strong><span>EU ranking</span></li>
                </ul>

                <div className="discover-intro__socials" aria-label="Deckzee's social media">

                  <a href="https://x.com/DeckzeeMain" aria-label="Deckzee on X" target="_blank" rel="noreferrer">

                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">

                      <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.735-8.835L1.854 2.25H8.08l4.253 5.622L18.244 2.25Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />

                    </svg>

                  </a>

                  <a href="https://www.youtube.com/@deckzee" aria-label="Deckzee on YouTube" target="_blank" rel="noreferrer">

                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">

                      <path fill="currentColor" d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.56A3.02 3.02 0 0 0 .5 6.2 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14C4.5 20.5 12 20.5 12 20.5s7.5 0 9.38-.56a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.8ZM9.75 15.52V8.48L15.82 12l-6.07 3.52Z" />

                    </svg>

                  </a>

                </div>

              </div>

            </section>

            <section className="creator-achievements" aria-labelledby="discover-achievements-title">

              <div className="discover-chapter__heading"><h2 id="discover-achievements-title">Deckzee&#8217;s achievements</h2></div>

              <AchievementGallery />

            </section>

          </div>



          <section className="discover-chapter discover-coaching" aria-labelledby="discover-coaching-title">

            <div className="coaching-grid">

              <article className="coaching-card coaching-card--season">

                <div className="coaching-card__season-head"><h2 id="discover-coaching-title">Seasonal<br />{' '}coaching</h2><span>With Deckzee</span></div>

                <img className="coaching-card__portrait" src={siteAsset('/creators/deckzee.png')} alt="Deckzeeâ€™s in-game portrait" loading="lazy" />

                <div className="coaching-card__season-copy"><p>Two months of coaching focused on your game and your goals.</p><Button href="/coaching" size="large" trailingIcon={<ArrowRight />}>Explore coaching</Button></div>

              </article>

              <article className="coaching-card coaching-card--plan">

                <img className="coaching-card__art" src={siteAsset('/discover/game-plans.jpg')} alt="" loading="lazy" />

                <div className="coaching-card__content"><h3>Personalized<br />{' '}game plans</h3><p>Build a clearer approach around your play, from practice to competition.</p></div>

              </article>

              <article className="coaching-card coaching-card--vod">

                <img className="coaching-card__art" src={siteAsset('/assets/vod-review.jpg')} alt="" loading="lazy" />

                <div className="coaching-card__content"><h3>VOD reviews</h3><p>Break down your decisions and find opportunities to improve.</p></div>

              </article>

              <article className="coaching-card coaching-card--calls">

                <img className="coaching-card__art" src={siteAsset('/discover/trio.jpg')} alt="" loading="lazy" />

                <div className="coaching-card__content"><h3>Private coaching calls</h3><p>Talk through your game directly with Deckzee.</p></div>

              </article>

            </div>

          </section>



        </div>

        <div className="discover-proof">
          <section className="discover-chapter discover-faq-section" aria-labelledby="discover-faq-title">

            <div className="discover-chapter__heading">

              <h2 id="discover-faq-title">Masterclass FAQ</h2>

            </div>

            <div className="discover-faq">

              {masterclassQuestions.map(({ question, answer }) => (

                <details key={question}>

                  <summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary>

                  <p>{answer}</p>

                </details>

              ))}

            </div>

          </section>

        <Vouches />
        </div>

      </div>

    </section>

  );

}



