'use client';

// Shared loading + error states for public pages that fetch from the API
// (previously these fetches used `.catch(() => {})` and silently failed —
// see TODO 3.1). Keep this tiny/unstyled-by-default so it inherits whatever
// container it's dropped into; pages pass a className for layout.
export function LoadingState({ label = 'กำลังโหลด…', className }: { label?: string; className?: string }) {
  return (
    <div className={className} style={{ padding: '80px 0', textAlign: 'center', color: 'var(--muted)' }}>
      {label}
    </div>
  );
}

export function ErrorState({
  message = 'โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
  onRetry,
  className,
}: {
  message?: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div className={className} style={{ padding: '80px 0', textAlign: 'center' }}>
      <p style={{ color: 'var(--muted)', marginBottom: 16 }}>{message}</p>
      <button className="btn" onClick={onRetry}>ลองอีกครั้ง · Retry</button>
    </div>
  );
}
