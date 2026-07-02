'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Stone } from '@/data/stones';
import { useStones } from '@/lib/useStones';
import { useStore, QTY_OPTS } from '@/context/StoreContext';
import { LoadingState, ErrorState } from '@/components/ui/DataState';
import Reveal from '@/components/ui/Reveal';
import Icon from '@/components/ui/Icon';
import Img from '@/components/ui/Img';

type PaletteItem = { id: string; qty: string; note: string; stone: Stone };

export default function PalettePage() {
  const router = useRouter();
  const { basket, removeFromBasket, updateBasket, clearBasket } = useStore();
  const { stones, loading, error, retry } = useStones();
  const [showConsult, setShowConsult] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const items: PaletteItem[] = basket
    .map(b => ({ ...b, stone: stones.find(s => s.id === b.id) }))
    .filter((x): x is PaletteItem => Boolean(x.stone));

  if (loading) return <div className="page"><div className="container"><LoadingState /></div></div>;
  if (error) return <div className="page"><div className="container"><ErrorState onRetry={retry} /></div></div>;

  return (
    <div className="page">
      <div className="container">
        <Reveal className="page-head">
          <span className="label">Your Selections</span>
          <h1 className="serif" style={{ fontSize: 'clamp(46px,6vw,80px)', fontWeight: 500, lineHeight: 1 }}>
            Project Inquiry Basket
          </h1>
          <p className="thai" style={{ maxWidth: '440px', marginTop: '16px', color: 'var(--ink-2)', fontSize: '15px', lineHeight: 1.8 }}>
            คัดเลือกหินสำหรับโปรเจกต์ ระบุปริมาณ และส่งคำขอปรึกษาโปรเจกต์มายังทีมงานของเรา
          </p>
        </Reveal>

        {items.length === 0 ? (
          <div className="pal-empty">
            <div className="serif">Your basket is empty</div>
            <p>เลือกหินจากคอลเล็กชันเพื่อเริ่มต้นโปรเจกต์ของคุณ</p>
            <button className="btn btn-solid" onClick={() => router.push('/collection')}>
              Browse Collection <span className="arr"><Icon.arrow /></span>
            </button>
          </div>
        ) : (
          <div className="pal-layout">
            {/* items */}
            <div>
              <div className="pal-count">{items.length} Stones Selected</div>
              {items.map(it => (
                <div className="pal-item" key={it.id}>
                  <Img className="thumb" src={it.stone.img} alt={it.stone.name} />
                  <div>
                    <div className="pi-head">
                      <div>
                        <div className="pi-name">{it.stone.name}</div>
                        <div className="pi-meta">{it.stone.material} · {it.stone.origin}</div>
                      </div>
                      <button className="rm" onClick={() => removeFromBasket(it.id)} aria-label="Remove">
                        <Icon.trash />
                      </button>
                    </div>
                    <div className="pi-field">
                      <div className="lab">Estimated Quantity</div>
                      <div className="qty-wrap">
                        <select
                          className="qty-select"
                          value={it.qty}
                          onChange={e => updateBasket(it.id, { qty: e.target.value })}
                        >
                          {QTY_OPTS.map(o => <option key={o}>{o}</option>)}
                        </select>
                        <span className="chev"><Icon.chevD /></span>
                      </div>
                    </div>
                    <div className="pi-field">
                      <div className="lab">Notes for this stone</div>
                      <textarea
                        className="pi-note"
                        placeholder="ความต้องการพิเศษ, ห้องที่ใช้งาน, ผิวสำเร็จ..."
                        value={it.note}
                        onChange={e => updateBasket(it.id, { note: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* summary */}
            <aside className="pal-summary">
              <h3>Ready to Proceed?</h3>
              <div className="sub">{items.length} stones in your project basket</div>
              {items.map(it => (
                <div className="sum-row" key={it.id}>
                  <span className="nm">{it.stone.name}</span>
                  <span className="q">{it.qty}</span>
                </div>
              ))}
              <button
                className="btn btn-solid btn-block"
                style={{ marginTop: '26px' }}
                onClick={() => { setSubmitted(false); setShowConsult(true); }}
              >
                Request Project Consultation
              </button>
              <p className="note">
                No payment required. Our project team will contact you within 24 hours.
              </p>
            </aside>
          </div>
        )}
      </div>

      {showConsult && (
        <ConsultModal
          items={items}
          submitted={submitted}
          onSubmitted={() => { setSubmitted(true); clearBasket(); }}
          onClose={() => setShowConsult(false)}
        />
      )}
    </div>
  );
}

interface CustomerInfo {
  name: string;
  email: string;
  phone: string;
  company: string;
  project: string;
}

function ConsultModal({
  items,
  submitted,
  onSubmitted,
  onClose,
}: {
  items: PaletteItem[];
  submitted: boolean;
  onSubmitted: () => void;
  onClose: () => void;
}) {
  const [info, setInfo] = useState<CustomerInfo>({ name: '', email: '', phone: '', company: '', project: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const set = (k: keyof CustomerInfo) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setInfo(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: info.name,
          email: info.email,
          phone: info.phone,
          company: info.company,
          project: info.project,
          channel: 'Palette',
          items: items.map(it => ({ stoneId: it.id, qty: it.qty, note: it.note })),
        }),
      });
      if (!res.ok) throw new Error();
      onSubmitted();
    } catch {
      setSubmitError('ส่งคำขอไม่สำเร็จ กรุณาลองใหม่อีกครั้ง หรือติดต่อทางโทรศัพท์');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="label">{submitted ? 'Inquiry Submitted' : 'Request Project Consultation'}</span>
          <button onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          {submitted ? (
            <>
              <div className="email-line">
                <div className="ic"><Icon.check /></div>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--ink)' }}>ส่งคำขอเรียบร้อยแล้ว</div>
                  <div style={{ fontSize: '13px', color: 'var(--muted)' }}>ทีมงาน Stoneclub จะติดต่อกลับภายใน 24 ชั่วโมง</div>
                </div>
              </div>
              <div className="email-sheet">
                <h4>New Project Inquiry — Stoneclub Thailand</h4>
                <div className="es-sub">Saved to our project team's queue</div>
                <hr />
                <div style={{ fontSize: '11px', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--gold)', marginBottom: '10px' }}>
                  Stones Requested
                </div>
                {items.map(it => (
                  <div className="es-row" key={it.id}>
                    <span className="k">{it.stone.name} · {it.stone.material}</span>
                    <span className="v">{it.qty}</span>
                  </div>
                ))}
                <hr />
                <div className="es-row">
                  <span className="k">Submitted</span>
                  <span className="v">{new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                </div>
                <div className="es-row">
                  <span className="k">Status</span>
                  <span className="v">Awaiting team response</span>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={submit}>
              <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 16 }}>
                กรุณากรอกข้อมูลติดต่อเพื่อให้ทีมงานส่งใบเสนอราคาสำหรับ {items.length} รายการที่เลือกไว้
              </p>
              <div className="field2">
                <div className="field">
                  <label>Full Name <span className="req">*</span></label>
                  <input required value={info.name} onChange={set('name')} />
                </div>
                <div className="field">
                  <label>Email <span className="req">*</span></label>
                  <input type="email" required value={info.email} onChange={set('email')} />
                </div>
              </div>
              <div className="field2">
                <div className="field">
                  <label>Phone</label>
                  <input value={info.phone} onChange={set('phone')} />
                </div>
                <div className="field">
                  <label>Company / Firm</label>
                  <input value={info.company} onChange={set('company')} />
                </div>
              </div>
              <div className="field">
                <label>Project details</label>
                <textarea
                  placeholder="Tell us about your project — timeline, location, style..."
                  value={info.project}
                  onChange={set('project')}
                />
              </div>
              {submitError && (
                <p className="thai" style={{ color: '#9a2b2b', fontSize: 13, marginTop: 4 }}>{submitError}</p>
              )}
              <button type="submit" className="btn btn-solid btn-block" style={{ marginTop: 12 }} disabled={submitting}>
                {submitting ? 'กำลังส่ง…' : 'Submit Consultation Request'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
