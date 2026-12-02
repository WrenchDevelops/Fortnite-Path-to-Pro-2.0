'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { siteAsset } from '../../../lib/site-assets';
import { progression } from './discovery-content';

const courses = [
  { slug: 'beginner', label: 'Beginner', ...progression.beginner, image: siteAsset('/masterclasses/beginner.png') },
  { slug: 'intermediate', label: 'Intermediate', ...progression.intermediate, image: siteAsset('/masterclasses/intermediate.png') },
  { slug: 'advanced', label: 'Advanced', ...progression.advanced, image: siteAsset('/masterclasses/advanced.png') },
  { slug: 'fighting', label: 'Fighting', range: 'All PR levels', detail: 'Focus on fighting skills across levels with Deckzee and MariusCow.', image: siteAsset('/discover/fighting.png') },
] as const;

export function MasterclassProgression() {
  const [active, setActive] = useState(0);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.12 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const canHover = () => window.matchMedia('(hover: hover)').matches;

  return (
    <div
      ref={ref}
      className="progression-cards"
      data-visible={visible}
      onMouseLeave={() => {
        if (canHover()) setActive(0);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setActive(0);
        }
      }}
    >
      {courses.map((course, index) => {
        const expanded = active === index;
        const number = String(index + 1).padStart(2, '0');
        return (
          <article
            key={course.slug}
            className={`progression-card progression-card--${course.slug}`}
            data-active={expanded}
            onMouseEnter={() => {
              if (canHover()) setActive(index);
            }}
          >
            <div className="progression-card__well" aria-hidden="true" />

            <div className="progression-card__figure" aria-hidden="true">
              <img
                className="progression-card__character"
                src={course.image}
                alt=""
                loading="lazy"
              />
            </div>

            <div className="progression-card__folder">
              <div className="progression-card__face">
                <span className="progression-card__number">{number}</span>
                <div className="progression-card__copy">
                  <h3 className="progression-card__title">{course.label}</h3>
                  <div
                    id={`progression-${course.slug}`}
                    className="progression-card__extras"
                    inert={!expanded ? true : undefined}
                  >
                    <div className="progression-card__extras-inner">
                      <span className="progression-card__range">{course.range}</span>
                      <p className="progression-card__detail">{course.detail}</p>
                      <Button
                        className="progression-card__cta"
                        href={`/${course.slug}`}
                        size="small"
                        trailingIcon={<ArrowUpRight size={16} />}
                      >
                        Explore Masterclass
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button
              className="progression-card__select"
              type="button"
              aria-expanded={expanded}
              aria-controls={`progression-${course.slug}`}
              aria-label={`${course.label} masterclass`}
              onClick={() => setActive(index)}
              onFocus={() => setActive(index)}
            />
          </article>
        );
      })}
    </div>
  );
}
