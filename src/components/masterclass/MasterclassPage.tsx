import { CatalogBreadcrumbPageLabel } from '../shell/catalog-breadcrumb';
import { courseDate, creatorMarks, relativeDate, type CoursePage } from '../../lib/masterclass-catalog';
import { Curriculum } from './Curriculum';
import { MasterclassRail } from './MasterclassRail';
import { MasterclassSession } from './MasterclassSession';
import { PurchasePanel } from './PurchasePanel';

function paragraphs(value: string) {
  const blocks = value.split(/\n\s*\n/).map((item) => item.trim()).filter(Boolean);
  return blocks.length > 0 ? blocks : [];
}

export function MasterclassPage({ course }: { course: CoursePage }) {
  const description = paragraphs(course.description);
  const primaryCreator = course.creator.split('&')[0]?.trim() ?? '';
  const marks = creatorMarks(course.creator);
  const initials = primaryCreator.slice(0, 1).toUpperCase() || 'P';
  return (
    <MasterclassSession slug={course.slug}>
      <CatalogBreadcrumbPageLabel label={course.title} />
      <article className="mc">
        <div className="mc-main">
        {course.slug !== 'coaching' && <div className="mc-trailer">
          <iframe
            title={`${course.title} trailer`}
            src={`https://www.youtube-nocookie.com/embed/${course.trailerId}?rel=0`}
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>}
        <header className="mc-intro">
          <div className="mc-meta">
            <span className="mc-game">Fortnite</span>
          </div>
          <h1>{course.slug === 'coaching' ? 'Coaching with Deckzee' : course.title}</h1>
          <p className="mc-creator"><span className="mc-creator__marks" aria-hidden="true">{marks.length > 0 ? marks.map(mark => <span className={`mc-creator__mark${mark.name === 'MariusCow' ? ' mc-creator__mark--portrait' : ''}`} key={mark.name}><img src={mark.src} alt="" /></span>) : <span className="mc-creator__mark">{initials}</span>}</span><span>Created by <strong>{course.creator}</strong></span></p>
        </header>
        <div className="mc-story">
          {course.slug === 'coaching' ? <p>Choose a focused 1:1 session or ongoing seasonal coaching to work on your Fortnite game.</p> : description.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          {(course.publishedAt || course.updatedAt) && <dl className="mc-dates">
            {course.publishedAt && <div><dt>Published</dt><dd>{courseDate(course.publishedAt)}</dd></div>}
            {course.updatedAt && <div><dt>Last updated</dt><dd>{courseDate(course.updatedAt)}</dd></div>}
          </dl>}
        </div>
        {course.slug !== 'coaching' && <Curriculum slug={course.slug} modules={course.modules} videoCount={course.videoCount} resourceCount={course.resourceCount} durationLabel={course.durationLabel} />}
        </div>
        <MasterclassRail>
          <PurchasePanel course={course} />
          <section className="mc-reviews" aria-labelledby="reviews-title">
            <div className="mc-reviews__card">
              <div className="mc-reviews__heading">
                <h2 id="reviews-title">Reviews</h2>
                {course.reviews.length > 0 && <span>{course.reviews.length}</span>}
              </div>
              <p className="mc-reviews__label">Community feedback</p>
              {course.reviews.length === 0 ? <p className="mc-reviews__empty">No reviews yet.</p> : <ul>
                {course.reviews.map((review) => <li key={review.id}>
                  <span className="mc-reviews__avatar" aria-hidden="true">{review.name.slice(0, 1).toUpperCase()}</span>
                  <span className="mc-reviews__person"><strong>{review.name}</strong><span>{relativeDate(review.createdAt)}</span></span>
                  <span className="mc-reviews__rating" aria-label={`${review.rating} out of 5`}>{`${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}`}</span>
                  <p>{review.excerpt}{review.verified ? <span className="mc-reviews__verified"> Verified purchaser</span> : null}</p>
                </li>)}
              </ul>}
            </div>
          </section>
        </MasterclassRail>
      </article>
    </MasterclassSession>
  );
}
