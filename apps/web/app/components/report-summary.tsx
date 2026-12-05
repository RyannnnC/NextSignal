import { ArrowDownOutlined, FolderOpenOutlined } from '@ant-design/icons';
import { Progress, Tag } from 'antd';
import type { Profile, Report } from '@nextsignal/contracts';
import { translate, type Locale } from '../../lib/i18n';
import { reportDecision } from '../../lib/report-presentation';
import { AppButton } from './app-button';
import styles from './report-detail.module.css';

/** 用该版本保存的资料和证据呈现决策摘要。 */
export function ReportSummary({ report, profile, locale }: {
  report: Report;
  profile: Profile | null;
  locale: Locale;
}) {
  const t = (text: string) => translate(locale, text);
  const decision = reportDecision(report, profile);
  const experiment = report.actions.reduce((first, action) => action.priority < first.priority ? action : first);
  const conflict = report.findings.find(item => item.status === 'contradicted');
  const finding = conflict ?? report.findings.find(item => item.id === experiment.findingId);
  const verdict = conflict
    ? 'Resolve the conflicting signals before investing'
    : 'Test on a small scale before investing';
  const money = new Intl.NumberFormat(locale === 'en' ? 'en-AU' : 'zh-CN', {
    style: 'currency', currency: 'AUD', minimumFractionDigits: 0,
  });

  return <section className={styles.recommendation} aria-labelledby="decision-summary">
    <div className={styles.decisionLead}>
      <div>
        <h2 id="decision-summary" tabIndex={-1}>{t(verdict)}</h2>
        <p className={styles.recommendationWhy}>{t(finding?.text ?? experiment.rationale)}</p>
        <p className={styles.nextExperiment}>{t('First experiment')}: <strong>{t(experiment.title)}</strong></p>
        <div className={`button-pair ${styles.actions}`}>
          <AppButton appearance="primary" href={`#action-${experiment.id}`} icon={<ArrowDownOutlined aria-hidden="true" />} iconPlacement="end">{t('First experiment')}</AppButton>
          <AppButton href="#report-evidence" icon={<FolderOpenOutlined aria-hidden="true" />} iconPlacement="end">{t('View evidence')}</AppButton>
        </div>
      </div>
      <figure className={styles.readiness} aria-label={`${t('Validation readiness')} ${decision.score}/10`}>
        <div aria-hidden="true"><Progress type="circle" size={88} percent={decision.score * 10} status="normal"
          strokeColor="var(--ns-primary)" railColor="var(--ns-border)" format={() => `${decision.score}/10`} /></div>
        <figcaption>{t('Validation readiness')}</figcaption>
      </figure>
    </div>
    <details className={styles.scoreDetails}>
      <summary>{t('How this score is calculated')}</summary>
      <p>{t('Two points per check. This measures preparation for validation.')}</p>
      <ul>{decision.checks.map(check => <li key={check.label}>
        <strong>{check.met ? '2/2' : '0/2'}</strong> {t(check.label)}
      </li>)}</ul>
    </details>
    <div className={styles.decisionFacts}>
      <div className={styles.fact} role="region" aria-labelledby="report-customers">
        <h3 id="report-customers">{t('Target customers')}</h3>
        <div>
          {decision.customers.length > 0 ? <ul className={styles.customerGroups}>
            {decision.customers.map(group => <li key={group}>
              <strong>{group}</strong>
              <span className={styles.customerTags}><Tag>{t('Fit to test')}</Tag><Tag color="warning">{t('Willingness to pay unknown')}</Tag></span>
            </li>)}
          </ul> : <p>{t('No customer segment specified. Start by picking one group to interview.')}</p>}
        </div>
      </div>
      <div className={styles.fact}>
        <h3>{t('Project budget (AUD)')}</h3>
        <div>
          <p>{decision.budget === undefined ? t('Budget and cost estimate unavailable') :
            <><strong>{money.format(decision.budget)}</strong> <Tag>{t('Founder supplied')}</Tag></>}</p>
          <div className={styles.budgetBar} aria-hidden="true">
            <Progress percent={decision.budgetPercent} status="normal" showInfo={false}
              strokeColor="var(--ns-primary)" railColor="var(--ns-border)" />
          </div>
          <div className={styles.budgetScale}>
            <span>{money.format(decision.budgetMinimum)}</span><span>{t('Logarithmic scale')}</span>
            <span>{money.format(decision.budgetMaximum)}+</span>
          </div>
        </div>
      </div>
      <div className={styles.fact}>
        <h3>{t('Target region')}</h3>
        <p>{decision.targetRegion ?? (report.geography.state ? `${report.geography.state}, ${t('Australia')}` : t('Australia-wide'))}</p>
      </div>
    </div>
  </section>;
}
