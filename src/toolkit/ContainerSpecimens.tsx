'use client';

import Image from 'next/image';
import { ArrowRight, PanelTopOpen, ShoppingBag, X } from 'lucide-react';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import loginArt from '../assets/containers/login.png';
import onboardingArt from '../assets/containers/onboarding.png';
import shoppingArt from '../assets/containers/shopping.png';
import { Button } from '../components/ui/Button';
import { Input, PasswordInput } from '../components/ui/Input';
import { NavItem } from '../components/ui/NavItem';
import { Panel } from '../components/ui/Panel';
import { Section } from './Section';
import { toolkitRoot } from './shared';

const providers = [
  { id: 'google', name: 'Google' },
  { id: 'discord', name: 'Discord' },
  { id: 'x', name: 'X' },
  { id: 'twitch', name: 'Twitch' },
] as const;

export function LoginContainer() {
  const [feedback, setFeedback] = useState('');
  const title = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.currentTarget.reset();
    setFeedback('Sign-in preview complete.');
  }

  return (
    <Panel className="kit-flow-panel kit-login" aria-labelledby={title}>
      <form className="kit-flow-form" onSubmit={submit} onChange={() => setFeedback('')} autoComplete="off">
        <div className="kit-flow-heading">
          <h3 className="type-page" id={title}>Welcome back</h3>
          <p className="type-secondary">Sign in to your Path to Pro account.</p>
        </div>
        <div className="kit-provider-list" role="group" aria-label="Sign-in provider previews">
          {providers.map(({ id, name }) => (
            <Button key={id} variant="secondary" size="large" className="kit-provider"
              data-provider={id} onClick={() => setFeedback(name + ' sign-in preview selected.')}>
              {name}
            </Button>
          ))}
        </div>
        <Input label="Email address" type="email" placeholder="you@example.com" required />
        <PasswordInput label="Password" placeholder="Enter your password" required />
        <Button type="submit" size="large" trailingIcon={<ArrowRight />}>Sign in</Button>
        <p className="type-secondary kit-flow-footer">
          New here? <a className="type-link" href="#onboarding-container">Set up your profile</a>
        </p>
        <p className="kit-flow-status type-caption" role="status">{feedback}</p>
      </form>
      <div className="kit-flow-art kit-login-art">
        <Image src={loginArt} alt="Path to Pro sunflower mascot on a floating island"
          sizes="(max-width: 1279px) 220px, 480px" />
      </div>
    </Panel>
  );
}

export function OnboardingContainer() {
  const title = useId();
  const hint = useId();
  const [username, setUsername] = useState('');
  const [complete, setComplete] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setComplete(true);
  }

  return (
    <Panel className="kit-flow-panel kit-onboarding" aria-labelledby={title}>
      <div className="kit-flow-art kit-onboarding-art">
        <Image src={onboardingArt} alt="Sunflower mascot checking a map next to a trail sign"
          sizes="(max-width: 1279px) 220px, 480px" />
      </div>
      <form className="kit-flow-form" onSubmit={submit} autoComplete="off">
        <div className="kit-flow-heading">
          <h3 className="type-page" id={title}>Make it yours</h3>
          <p className="type-secondary">Choose the name other players will see on your Path to Pro profile.</p>
        </div>
        <div className="kit-flow-field">
          <Input label="Username" placeholder="Choose a username" value={username}
            onChange={(event) => { setUsername(event.target.value); setComplete(false); }}
            required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" aria-describedby={hint} />
          <p className="type-caption" id={hint}>3–20 letters, numbers, or underscores.</p>
        </div>
        <Button type="submit" size="large" disabled={username === ''} trailingIcon={<ArrowRight />}>Continue</Button>
        <p className="kit-flow-status type-caption" role="status">
          {complete ? `Profile preview ready for ${username}.` : ''}
        </p>
      </form>
    </Panel>
  );
}

export function ShoppingContainer() {
  const title = useId();
  const body = useId();
  const [open, setOpen] = useState(true);

  return (
    <Panel className="kit-flow-panel kit-shopping" aria-labelledby={title}>
      <header className="kit-shopping-header">
        <h3 className="type-label" id={title}>
          <ShoppingBag className="icon icon--small" aria-hidden="true" /> Shopping bag
        </h3>
        <Button variant="icon-only" size="small" className="kit-shopping-toggle"
          aria-label={open ? 'Close shopping bag' : 'Open shopping bag'} aria-controls={body}
          aria-expanded={open} leadingIcon={open ? <X /> : <PanelTopOpen />}
          onClick={() => setOpen(!open)} />
      </header>
      <div className="kit-shopping-body" id={body} hidden={!open}>
        <div className="kit-flow-art kit-shopping-art">
          <Image src={shoppingArt} alt="Sunflower mascot watering a wilted plant"
            sizes="(max-width: 660px) 180px, 260px" />
        </div>
        <div className="kit-shopping-message">
          <div className="kit-flow-heading">
            <h4 className="type-section">Nothing in your bag yet</h4>
            <p className="type-secondary">Items you add while browsing will appear here.</p>
          </div>
          <Button href={toolkitRoot} trailingIcon={<ArrowRight />}>Continue browsing</Button>
        </div>
      </div>
    </Panel>
  );
}

export function ContainerSpecimens() {
  return (
    <Section id="containers" title="Containers" description="Login, profile setup, and shopping previews. Use sample details in the forms.">
      <nav className="kit-container-links" aria-label="Container examples">
        <NavItem href="#login-container">Login</NavItem>
        <NavItem href="#onboarding-container">Onboarding</NavItem>
        <NavItem href="#shopping-container">Shopping</NavItem>
      </nav>
      <div className="kit-container-examples">
        <section className="kit-container-example" id="login-container" aria-labelledby="login-example">
          <h2 className="type-label" id="login-example">Login container</h2>
          <LoginContainer />
        </section>
        <section className="kit-container-example" id="onboarding-container" aria-labelledby="onboarding-example">
          <h2 className="type-label" id="onboarding-example">Onboarding container</h2>
          <OnboardingContainer />
        </section>
        <section className="kit-container-example" id="shopping-container" aria-labelledby="shopping-example">
          <h2 className="type-label" id="shopping-example">Shopping container</h2>
          <ShoppingContainer />
        </section>
      </div>
    </Section>
  );
}
