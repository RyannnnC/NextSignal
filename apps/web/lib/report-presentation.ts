import { Id, ProjectView, type Profile, type Report } from '@nextsignal/contracts';

const budgetMinimum = 100;
const budgetMaximum = 200_000;

/** 从该报告版本提取准备度和创始人预算。 */
export function reportDecision(report: Report, saved: Profile | null) {
  const profile = saved ?? report.referenceProfile;
  const customer = profile?.customer.trim();
  const customers = customer && !customer.startsWith('Unknown —')
    ? [...new Set(customer.split(/[\n;；、]+/).map(group => group.trim()).filter(Boolean))]
    : [];
  const targetRegion = profile?.targetRegion?.trim();
  const budget = profile?.budgetAud ?? report.localOpportunity?.input.budgetAud;
  const hasVerifiedEvidence = (metric: 'market_context' | 'customer_validation') => report.evidence.some(item =>
    item.metric === metric && !item.synthetic && !item.stale && item.classification === 'VERIFIED_SOURCE'
  );
  const checks = [
    { label: 'Target customer specified', met: customers.length > 0 },
    { label: 'Target region specified', met: Boolean(targetRegion) },
    { label: 'Founder budget supplied', met: budget !== undefined },
    { label: 'Verified market context', met: hasVerifiedEvidence('market_context') },
    { label: 'Verified customer research', met: hasVerifiedEvidence('customer_validation') },
  ];
  return {
    customers, targetRegion, budget, checks,
    score: checks.filter(check => check.met).length * 2,
    budgetMinimum, budgetMaximum,
    budgetPercent: budget === undefined ? 0
      : 100 * Math.log(Math.min(budgetMaximum, Math.max(budgetMinimum, budget)) / budgetMinimum) / Math.log(budgetMaximum / budgetMinimum),
  };
}

/** 构造项目内指定报告的规范路径。 */
export function reportPath(projectId: string, reportId: string): string {
  return `/projects/${Id.parse(projectId)}/reports/${Id.parse(reportId)}`;
}
export function currentReportPath(projectId: string): string {
  return `/projects/${Id.parse(projectId)}/reports/current`;
}

export const activeRunStatuses = new Set(['queued', 'planning', 'collecting', 'analysing', 'validating']);
/** Allow only this app's UUID-based report route, never an arbitrary redirect. */
/** 仅接受站内的私有报告返回路径，防止开放重定向。 */
export function reportReturnPath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = /^\/projects\/([^/]+)\/reports\/([^/]+)$/.exec(value);
  if (!match || !Id.safeParse(match[1]).success) return undefined;
  if (match[2] === 'current') return currentReportPath(match[1]!);
  return Id.safeParse(match[2]).success ? reportPath(match[1]!, match[2]!) : undefined;
}
/** 校验项目与报告的归属关系，并准备展示所需的历史资料。 */
export function presentReport(input: unknown, projectId: string, reportId: string) {
  const project = ProjectView.parse(input);
  if (project.id !== Id.parse(projectId)) return null;
  const explicitId = reportId === 'current' ? null : Id.parse(reportId);
  const versions = project.reports.filter(report => report.projectId === projectId);
  const index = explicitId === null ? versions.length - 1 : versions.findIndex(report => report.id === explicitId);
  const report = versions[index];
  if (!report) return null;
  const profile = project.profiles.find(profile => profile.id === report.profileId);
  const updating = project.runs.some(run => activeRunStatuses.has(run.status));
  return { report, index, versions, updating, profile: profile?.content ?? null };
}
