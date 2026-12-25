import { Sprout } from 'lucide-react';

/** Khrion's assistant avatar: a little sprout. */
export function Avatar({ size = 44 }: { size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <Sprout size={size * 0.55} strokeWidth={2.2} />
    </span>
  );
}
