'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDownUp, BadgeCheck, Check, Crosshair, MapPin, MessageCircle, Search, SlidersHorizontal, UsersRound } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { useAccountSession } from '../../../lib/account/use-account';
import { trioFinderCompletionHref, trioFinderCompletionLabel, trioFinderReady } from '../../../lib/profile/trio-readiness';
import { TrioMessagesAction } from './TrioMessagesAction';
import { trioShowcaseRoster } from './discovery-content';

const steps = [
  { title: 'Set up your profile', detail: 'Show teammates what you bring to the game.', action: 'profile' as const },
  { title: 'Find players', detail: 'Discover players who fit your goals.', action: 'players' as const },
  { title: 'Build your trio', detail: 'Start a conversation and find your team.', action: 'messages' as const },
];

const deckzee = trioShowcaseRoster[0].src;
const roster = trioShowcaseRoster;
const prGraphLine =
  'M0 66 C32 65, 48 58, 68 54 C88 50, 104 44, 126 41 C148 38, 168 30, 190 25 C212 20, 238 15, 280 11';
const prGraphFill = `${prGraphLine} L280 88 L0 88 Z`;
const prPosterLine =
  'M0 48 C26 47, 44 40, 66 35 C88 30, 106 24, 128 21 C150 18, 170 13, 192 9 C174 11, 188 7, 200 4';

const spring = { type: 'spring' as const, stiffness: 170, damping: 22, mass: 0.92 };

function Face({ src, large = false }: { src: string; large?: boolean }) {
  return <img className={`trio-face${large ? ' trio-face--large' : ''}`} src={src} alt="" />;
}

function ProfilePoster() {
  return <div className="trio-poster trio-poster--profile" aria-hidden="true">
    <div className="trio-poster__top"><span>Profile</span><span>Example</span></div>
    <Face src={deckzee} large />
    <strong>Deckzee</strong>
    <em>IGL · EU</em>
    <svg viewBox="0 0 200 54" preserveAspectRatio="none"><path d={prPosterLine} /></svg>
  </div>;
}

function PlayersPoster() {
  return <div className="trio-poster trio-poster--players" aria-hidden="true">
    <div className="trio-poster__top"><span>Players</span><span>Example</span></div>
    {roster.map(player => <div className="trio-poster__row" key={player.name}><Face src={player.src} /><div><strong>{player.name}</strong><em>{player.role}</em></div></div>)}
  </div>;
}

function ChatPoster() {
  return <div className="trio-poster trio-poster--chat" aria-hidden="true">
    <div className="trio-poster__top"><span>Messages</span><span>Example</span></div>
    <div className="trio-poster__row"><Face src={deckzee} /><div><strong>Deckzee</strong><em>In conversation</em></div></div>
    <p>Want to practice?</p>
    <p>Let’s play.</p>
    <span className="trio-poster__preview"><UsersRound /> Invitation preview</span>
  </div>;
}

const deckzeeProfile = {
  displayName: 'Deckzee',
  realName: 'Simon Stellan',
  country: 'Denmark',
  region: 'Europe',
  role: 'IGL',
  otherRoles: 'Fragger, Support',
  strongSuit: 'Game Sense',
  playtime: '7 hours',
  age: '20',
  input: 'Keyboard and mouse',
  experience: 'Professional',
  pr: '113,889',
} as const;

const rankedRoster = [...roster].sort((left, right) => {
  const value = (label: string) => Number(label.replace(/[^\d]/g, '')) || 0;
  return value(right.prLabel) - value(left.prLabel);
});

const deckzeeDetails = [
  ['Primary role', deckzeeProfile.role],
  ['Other roles', deckzeeProfile.otherRoles],
  ['Strong suit', deckzeeProfile.strongSuit],
  ['Daily playtime', deckzeeProfile.playtime],
  ['Age', deckzeeProfile.age],
  ['Input', deckzeeProfile.input],
  ['Experience', deckzeeProfile.experience],
] as const;

function ProfileDetail({ active }: { active: boolean }) {
  return <div className={`trio-demo trio-demo--profile${active ? ' trio-demo--active' : ''}`} aria-hidden="true">
    <div className="trio-demo__bar"><span>Competitive profile</span><span>Verified creator</span></div>
    <div className="trio-demo__identity">
      <Face src={deckzee} large />
      <div>
        <strong>{deckzeeProfile.displayName}</strong>
        <span>{deckzeeProfile.realName} <i>·</i> {deckzeeProfile.country}</span>
        <span><Crosshair /> {deckzeeProfile.role} <i>·</i> <MapPin /> {deckzeeProfile.region}</span>
      </div>
      <BadgeCheck className="trio-demo__verified" />
    </div>
    <div className="trio-demo__metrics">
      <div><span>PR</span><strong>{deckzeeProfile.pr}</strong></div>
      <div><span>Playtime</span><strong>{deckzeeProfile.playtime}</strong></div>
      <div><span>Role</span><strong>{deckzeeProfile.role}</strong></div>
      <div><span>Region</span><strong>EU</strong></div>
    </div>
    <div className="trio-demo__profile-grid">
      <div className="trio-demo__graph">
        <div><span>Power ranking</span><strong>{deckzeeProfile.pr} <small>PR</small></strong></div>
        <svg viewBox="0 0 280 88" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="trio-pr-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(252 210 62 / 22%)" /><stop offset="100%" stopColor="rgb(252 210 62 / 0%)" /></linearGradient></defs>
          <path className="trio-demo__graph-fill" fill="url(#trio-pr-fill)" d={prGraphFill} />
          <path className="trio-demo__graph-line" d={prGraphLine} pathLength="1" />
        </svg>
      </div>
      <dl className="trio-demo__stats">
        {deckzeeDetails.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>
  </div>;
}

function PlayersDetail({ active }: { active: boolean }) {
  return <div className={`trio-demo trio-demo--players${active ? ' trio-demo--active' : ''}`} aria-hidden="true">
    <div className="trio-demo__bar"><span>Players</span><span>Example</span></div>
    <div className="trio-demo__search"><Search /><span className="trio-demo__query">IGL</span><span className="trio-demo__search-cursor" /></div>
    <div className="trio-demo__filters"><span><MapPin /> EU</span><span><Crosshair /> IGL</span><span><SlidersHorizontal /> PR 50K–200K</span><span><ArrowDownUp /> PR descending</span></div>
    <div className="trio-demo__results">{rankedRoster.map(player => <div className="trio-demo__result" key={player.name}><Face src={player.src} /><div><strong>{player.name}</strong><span>{player.role} · {player.region}</span></div><b>{player.prLabel} PR</b></div>)}</div>
  </div>;
}

function ChatDetail({ active }: { active: boolean }) {
  return <div className={`trio-demo trio-demo--chat${active ? ' trio-demo--active' : ''}`} aria-hidden="true">
    <div className="trio-demo__bar"><span>Messages</span><span>Example</span></div>
    <div className="trio-demo__chat-head"><Face src={deckzee} /><div><strong>Deckzee</strong><span><Check /> Request accepted</span></div><MessageCircle /></div>
    <div className="trio-demo__conversation"><p>Hey, want to practice together?</p><p>Sounds good. Let’s play!</p><p className="trio-demo__invite"><UsersRound /> Trio invitation <span>Preview</span></p></div>
    <div className="trio-demo__chat-input">Message Deckzee</div>
  </div>;
}

const posters = [ProfilePoster, PlayersPoster, ChatPoster];
const details = [ProfileDetail, PlayersDetail, ChatDetail];

function pose(active: boolean, stackIndex: number, narrow: boolean) {
  if (active) return { left: '0%', top: '0%', width: narrow ? '100%' : '78%', height: narrow ? '62%' : '100%', rotateX: 0, rotateY: 0, rotateZ: 0, z: 0, y: 0 };
  if (narrow) {
    return stackIndex === 0
      ? { left: '4%', top: '66%', width: '44%', height: '32%', rotateX: 10, rotateY: -18, rotateZ: -6, z: -50, y: 0 }
      : { left: '52%', top: '66%', width: '44%', height: '32%', rotateX: 8, rotateY: -12, rotateZ: 5, z: -10, y: 0 };
  }
  return stackIndex === 0
    ? { left: '70%', top: '0%', width: '30%', height: '48%', rotateX: 8, rotateY: -28, rotateZ: -8, z: -90, y: 0 }
    : { left: '74%', top: '46%', width: '28%', height: '50%', rotateX: 6, rotateY: -16, rotateZ: 6, z: -20, y: 0 };
}

export function TrioWorkflow() {
  const stage = useRef<HTMLDivElement>(null);
  const previousActive = useRef(2);
  const [active, setActive] = useState(0);
  const [narrow, setNarrow] = useState(false);
  const reduced = useReducedMotion() === true;
  const { profile, ready: sessionReady } = useAccountSession();
  const trioReady = profile ? trioFinderReady(profile) : false;
  const needsTrioSetup = sessionReady && profile?.onboardingComplete === true && !trioReady;

  function select(index: number) {
    setActive((current) => {
      if (current !== index) previousActive.current = current;
      return index;
    });
  }

  useLayoutEffect(() => {
    const node = stage.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 760));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const motionTransition = reduced ? { duration: 0 } : spring;
  return <section className="discover-chapter trio-showcase" aria-labelledby="discover-trio-title">
    <div className="trio-showcase__frame">
      <div className="discover-chapter__heading trio-showcase__heading"><h2 id="discover-trio-title">Find your trio</h2><p>Set up your profile, discover players, and build your team.</p></div>
      <div ref={stage} className="trio-showcase__stage" aria-label="Trio feature demonstrations" data-narrow={narrow || undefined}>
        <div className="trio-showcase__plate" aria-hidden="true" />
        {steps.map((step, index) => {
          const isActive = active === index;
          const stackIndex = index === previousActive.current ? 1 : 0;
          const Poster = posters[index];
          const Detail = details[index];
          const resting = pose(isActive, isActive ? 1 : stackIndex, narrow);
          return <motion.div
            key={step.title}
            className={`trio-showcase__card ${isActive ? 'trio-showcase__card--active' : 'trio-showcase__card--stack'}`}
            initial={false}
            animate={resting}
            whileHover={reduced ? undefined : isActive ? { rotateY: -3, rotateX: 2, z: 24 } : { ...resting, rotateY: resting.rotateY / 2, rotateZ: resting.rotateZ / 2, z: 36, y: -12 }}
            transition={motionTransition}
            style={{ zIndex: isActive ? 5 : 2 + (isActive ? 0 : stackIndex) }}
          >
            <div className="trio-showcase__visual">
              <motion.div className="trio-showcase__layer" animate={{ opacity: isActive ? 0 : 1 }} transition={reduced ? { duration: 0 } : { duration: 0.28 }}>
                <Poster />
              </motion.div>
              <motion.div className="trio-showcase__layer" animate={{ opacity: isActive ? 1 : 0 }} transition={reduced ? { duration: 0 } : { duration: 0.35, delay: isActive ? 0.08 : 0 }}>
                <Detail active={isActive} />
              </motion.div>
            </div>
            {isActive && <div className="trio-showcase__copy"><h3>{step.title}</h3><p>{step.detail}</p></div>}
            {!isActive && <button className="trio-showcase__select" type="button" aria-label={`Show ${step.title} showcase`} onClick={() => select(index)} />}
          </motion.div>;
        })}
      </div>
      <div className="trio-showcase__action">{!sessionReady ? <span className="trio-action-skeleton" aria-label="Loading trio actions" role="status" /> : needsTrioSetup ? <Button href={trioFinderCompletionHref(profile!)} size="large">{trioFinderCompletionLabel(profile!)}</Button> : steps[active].action === 'profile' ? <Button href="/settings/about" size="large">Set up profile</Button> : steps[active].action === 'players' ? <Button href="/players" size="large">Browse players</Button> : <TrioMessagesAction />}</div>
      <div className="trio-showcase__pagination" aria-label="Choose a showcase">{steps.map((step, index) => <button type="button" key={step.title} className={index === active ? 'is-active' : ''} onClick={() => select(index)} aria-label={`Show ${step.title} showcase`} aria-pressed={index === active} />)}</div>
    </div>
  </section>;
}
