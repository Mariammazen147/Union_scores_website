export type BadgeAward = { badge_code: string; week_start: string; value: number; badges: { name_ar: string; emoji: string; description: string } | null };

export function BadgeChip({ a }: { a: BadgeAward }) {
  return (
    <span className="badge" title={`${a.badges?.description} · week of ${a.week_start}`}>
      {a.badges?.emoji} <span className="ar" lang="ar">{a.badges?.name_ar}</span>
    </span>
  );
}
