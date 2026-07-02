'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStone } from '@/lib/useStones';
import { useStore } from '@/context/StoreContext';
import { LoadingState, ErrorState } from '@/components/ui/DataState';
import Icon from '@/components/ui/Icon';
import Img from '@/components/ui/Img';

export default function ProductPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { inBasket, addToBasket } = useStore();
  const { stone: s, loading, error, notFound, retry } = useStone(params.id);

  const [active, setActive] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  // Different stones can have different gallery lengths — reset to the first
  // image whenever the visitor navigates to a different product, otherwise a
  // stale index could point past the end of the new stone's `views` array.
  useEffect(() => {
    setActive(0);
    setZoomOpen(false);
  }, [params.id]);

  if (loading) return <div className="page"><div className="container"><LoadingState /></div></div>;
  if (notFound) {
    return (
      <div className="page">
        <div className="container">
          <button className="back-link" onClick={() => router.push('/collection')}>
            <Icon.arrowL /> Back to Collection
          </button>
          <div className="no-result">Stone not found.</div>
        </div>
      </div>
    );
  }
  if (error || !s) {
    return <div className="page"><div className="container"><ErrorState onRetry={retry} /></div></div>;
  }

  // Real gallery from the StoneImage relation when the stone has one;
  // otherwise fall back to just the primary image (no more fake "Macro
  // Detail" / stock-photo placeholders — see TODO 2.3).
  const views = s.images && s.images.length > 0
    ? s.images.map((img) => ({ img: img.url, label: img.alt || s.name }))
    : [{ img: s.img, label: s.name }];
  // Defensive clamp: the reset effect above handles the common case, but this
  // guards the render that happens before that effect fires when navigating
  // between stones with different gallery lengths.
  const activeIdx = Math.min(active, views.length - 1);
  const added = inBasket(s.id);

  const contactWithStone = (subject: 'sample' | 'specs') =>
    router.push(`/contact?stone=${encodeURIComponent(s.name)}&subject=${subject}`);

  return (
    <div className="page">
      <div className="container">
        <button className="back-link" onClick={() => router.push('/collection')}>
          <Icon.arrowL /> Back to Collection
        </button>

        <div className="prod-grid">
          {/* gallery */}
          <div>
            <div className="prod-main">
              <Img className="prod-mainimg" src={views[activeIdx].img} alt={s.name} />
              <button className="prod-zoom" aria-label="Zoom" onClick={() => setZoomOpen(true)}>
                <Icon.zoom />
              </button>
            </div>
            {views.length > 1 && (
              <div className="prod-thumbs">
                {views.map((v, i) => (
                  <button
                    key={i}
                    className="prod-thumb"
                    onClick={() => setActive(i)}
                    style={i === activeIdx ? { outline: '2px solid var(--gold)', outlineOffset: '-2px' } : undefined}
                  >
                    <Img src={v.img} alt={v.label} />
                    <span className="tlabel">{v.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* info */}
          <div className="prod-info">
            {s.premium && <span className="badge-prem">Premium</span>}
            <h1 className="prod-title">{s.name}</h1>
            <div className="prod-sub">{s.material} · {s.origin}</div>
            <p className="prod-desc">{s.desc}</p>
            <p className="prod-thaidesc">{s.thai}</p>

            <div className="prod-tags">
              {s.tags.map(tag => (
                <button
                  key={tag}
                  className="prod-tag"
                  onClick={() => router.push(`/collection?tag=${encodeURIComponent(tag)}`)}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="spec-label">Technical Specifications</div>
            <table className="spec-table">
              <tbody>
                <tr><td>Material</td><td>{s.material}</td></tr>
                <tr><td>Origin</td><td>{s.origin}</td></tr>
                <tr><td>Finish</td><td>{s.finish}</td></tr>
                <tr><td>Color</td><td>{s.color}</td></tr>
                {Object.entries(s.spec).map(([k, v]) => (
                  <tr key={k}><td>{k}</td><td>{v}</td></tr>
                ))}
                <tr>
                  <td>Applications</td>
                  <td style={{ maxWidth: '260px' }}>{s.applications}</td>
                </tr>
              </tbody>
            </table>

            <div className="prod-actions">
              {added ? (
                <button className="btn btn-block in-basket">
                  <Icon.check /> In Your Project Basket
                </button>
              ) : (
                <button className="btn btn-block btn-solid" onClick={() => addToBasket(s.id)}>
                  <Icon.basket /> Add to Project Basket
                </button>
              )}
              <div className="row2">
                <button className="btn" onClick={() => contactWithStone('sample')}>
                  <Icon.mail /> Request Sample
                </button>
                <button className="btn" onClick={() => contactWithStone('specs')}>
                  <Icon.doc /> Get Specs
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {zoomOpen && (
        <div className="modal-back" onClick={() => setZoomOpen(false)}>
          <div
            className="modal"
            style={{ maxWidth: '90vw', width: 'auto', padding: 0, background: 'transparent', boxShadow: 'none' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setZoomOpen(false)}
              aria-label="Close"
              style={{
                position: 'absolute', top: -36, right: 0, background: 'none', border: 'none',
                color: '#fff', fontSize: 28, cursor: 'pointer', lineHeight: 1,
              }}
            >
              ×
            </button>
            <img
              src={views[activeIdx].img}
              alt={s.name}
              style={{ maxWidth: '90vw', maxHeight: '85vh', display: 'block', borderRadius: 4 }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
