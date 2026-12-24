export type Interval = 'DAY' | 'WEEK' | 'MONTH';
export type Period = 7 | 30 | 90;
export interface UsageMember {
  userId: number;
  nickname: string;
}

export interface RecentMember extends UsageMember {
  lastSeenAt: string;
  device: string;
  browser: string;
}

export interface LiveUsage {
  asOf: string;
  members: number;
  guests: number;
  recent: RecentMember[];
}

export interface UsagePage<T> {
  total: number;
  items: T[];
}

export interface MemberActivity extends RecentMember {
  visits: number;
  visitDays: number;
  active: boolean;
}

export interface Visit {
  startedAt: string;
  lastSeenAt: string;
  activeSeconds: number;
  device: string;
  browser: string;
  source: string;
}

export interface InactiveMember extends UsageMember {
  createdAt: string;
  lastSeenAt: string | null;
}

export interface Breakdown {
  label: string;
  count: number;
}

export interface Trend {
  date: string;
  members: number;
  guests: number;
  visits: number;
}

export interface UsageSummary {
  asOf: string;
  trackingSince: string | null;
  members: number;
  guests: number;
  visits: number;
  newMembers: number;
  returningMembers: number;
  repeatMembers: number;
  averageSeconds: number;
  authors: number;
  signups: number;
  returnedSignups: number;
  trend: Trend[];
  devices: Breakdown[];
  browsers: Breakdown[];
  sources: Breakdown[];
  hours: { day: number; hour: number; count: number }[];
}

export interface ContentUsage {
  features: Breakdown[];
  posts: { postId: number; title: string; category: string; count: number }[];
  observatories: Breakdown[];
}

export interface SecurityUsage extends UsagePage<{ occurredAt: string; kind: string; detail: string }> {
  failures: number;
  abnormal: number;
  blocks: number;
}

export type UsageReport =
  | { type: 'live'; data: LiveUsage }
  | { type: 'members'; data: UsagePage<MemberActivity> }
  | { type: 'visits'; data: UsagePage<Visit> }
  | { type: 'inactive'; data: UsagePage<InactiveMember> & { trackingSince: string | null } }
  | { type: 'summary'; data: UsageSummary }
  | { type: 'content'; data: ContentUsage }
  | { type: 'security'; data: SecurityUsage };

export type UsageFilter =
  | { type: 'live' }
  | { type: 'members'; days: Period; q: string; page: number }
  | { type: 'visits'; days: Period; userId: number; page: number }
  | { type: 'inactive'; threshold: Period; q: string; page: number }
  | { type: 'summary'; days: Period; interval: Interval }
  | { type: 'content'; days: Period }
  | { type: 'security'; days: Period; page: number };
