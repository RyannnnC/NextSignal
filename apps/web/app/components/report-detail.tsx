'use client';

import { AppButton } from './app-button';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Tag } from 'antd';
import { ArrowLeftOutlined, CalendarOutlined, DownOutlined, FileTextOutlined, FolderOpenOutlined, HistoryOutlined, InfoCircleOutlined, LockOutlined, ProfileOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { Id, isSydneyReferenceIdea } from '@nextsignal/contracts';
import { api, ClientApiError } from '../../lib/client-api';
import { currentReportPath, presentReport, reportPath } from '../../lib/report-presentation';
import { publicExample } from '../../lib/public-example';
import { ReportView } from '../report-view';
import { ReportSummary } from './report-summary';
import { useLanguage } from './site-shell';
import { LoadingState, UiAlert } from './ui-feedback';
import styles from './report-detail.module.css';

type Presentation = NonNullable<ReturnType<typeof presentReport>>;
/** 从私有项目接口加载指定报告，并处理会话和读取失败状态。 */
export function ReportDetail({projectId,reportId}: {projectId: string;reportId: string}) {
  const {locale,t,realAuth} = useLanguage();
  const [view,setView] = useState<Presentation | null>(null);
  const [state,setState] = useState<'loading' | 'ready' | 'signin' | 'missing' | 'error'>('loading');
  const [retry,setRetry] = useState(0);
  const [fragment, setFragment] = useState('');
  const followsCurrent = reportId === 'current';
  const valid = Id.safeParse(projectId).success && (followsCurrent || Id.safeParse(reportId).success);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setView(null); setState('loading');
    if (!valid) { setState('missing'); return; }
    async function load(background = false) {
      try {
        const result = presentReport(await api(`projects/${projectId}`), projectId, reportId);
        if (!active) return;
        setView(result);
        setState(result ? 'ready' : 'missing');
        if (followsCurrent && result) timer = setTimeout(() => void load(true), result.updating ? 1500 : 10000);
      } catch (error) {
        if (!active) return;
        const status = error instanceof ClientApiError ? error.status : undefined;
        if (background && status !== 401 && status !== 403 && status !== 404) {
          timer = setTimeout(() => void load(true), 5000);
          return;
        }
        setView(null);
        setState(status === 401 ? 'signin' : status === 403 || status === 404 ? 'missing' : 'error');
      }
    }
    void load();
    return () => { active = false; clearTimeout(timer); };
  },[projectId,reportId,followsCurrent,valid,retry]);
  // Re-check private data after returning to a tab or changing local sessions elsewhere.
  useEffect(() => {
    /** 清除当前报告视图并重新请求授权数据。 */
    const refresh = () => { setView(null); setState('loading'); setRetry(value=>value+1); };
    window.addEventListener('focus',refresh);
    return () => window.removeEventListener('focus',refresh);
  },[]);
  useEffect(() => {
    const readFragment = () => setFragment(window.location.hash.slice(1));
    readFragment();
    window.addEventListener('hashchange', readFragment);
    return () => window.removeEventListener('hashchange', readFragment);
  }, []);
  const back = <Link className={styles.back} href={valid ? `/validate/${projectId}/review` : '/validate'}>
    <ArrowLeftOutlined aria-hidden="true" />{t('Back to project')}
  </Link>;
  if (state !== 'ready' || !view || view.report.projectId !== projectId || (!followsCurrent && view.report.id !== reportId)) {
    return <div className={styles.layout}>{back}<h1>{t('Private preview report')}</h1>
      {state === 'loading' && <LoadingState label={t('Loading report…')} />}
      {state === 'signin' && <section><h2>{t('Sign in to view this report')}</h2><p>{t('Reports are only available to their local account.')}</p>
        <AppButton appearance="primary" href={`/auth/sign-in?next=${encodeURIComponent(followsCurrent ? currentReportPath(projectId) : reportPath(projectId,reportId))}`}>{t(realAuth ? 'Sign In' : 'Sign in locally')}</AppButton>
      </section>}
      {state === 'missing' && <UiAlert type="error" title={t('Report unavailable. It may have been deleted or belong to another account.')} />}
      {state === 'error' && <div className="flow-content">
        <UiAlert type="error" title={t('Could not load the report. Check the local worker and try again.')} />
        <div><AppButton onClick={() => setRetry(value => value + 1)}>{t('Try again')}</AppButton></div>
      </div>}
    </div>;
  }

  const { report, profile, index, versions, updating } = view;
  const savedProfile = profile ?? report.referenceProfile;
  const latest = versions.at(-1)?.id === report.id;
  const summary = Array.from((profile ?? report.referenceProfile)?.summary.replace(/\s+/g, ' ') ?? '');
  const title = summary.length > 92 ? summary.slice(0, 92).join('').trimEnd() + '…' : summary.join('');
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-AU' : 'zh-CN', { dateStyle: 'medium' });

  return <div className={styles.layout}>
    {back}
    <header className={styles.reportHeader}>
      <div className={styles.status}><Tag icon={<LockOutlined aria-hidden="true" />}>{t('Private preview report')}</Tag>
        <Tag color="warning">{t('Includes simulated content')}</Tag>
        {report.localOpportunity && <Tag>{t('Local Opportunity Brief')}</Tag>}
        {report.evidence.some(item => item.provider === 'abs' && item.classification === 'VERIFIED_SOURCE') &&
          <Tag>{t('Development report with ABS data')}</Tag>}
        {!report.localOpportunity && report.evidence.some(item => item.sourceRef === 'apple:store:sydney') &&
          <Tag>{t('Sydney computer repair reference report')}</Tag>}</div>
      <h1>{t(report.referenceProfile && isSydneyReferenceIdea(title) ? publicExample.title : title || report.title)}</h1>
      <ul className={styles.meta}>
        <li><HistoryOutlined aria-hidden="true" />{t('Report version')} {index + 1}</li>
        <li><CalendarOutlined aria-hidden="true" /><time dateTime={report.createdAt}>{date.format(new Date(report.createdAt))}</time></li>
        <li><InfoCircleOutlined aria-hidden="true" />{t('Not human reviewed')}</li>
      </ul>
      {updating && followsCurrent && <UiAlert className={styles.updateNotice ?? ''} title={t('A new report is being generated. The last available version is shown below.')} />}
      {!latest && <AppButton appearance="text" href={currentReportPath(projectId)}>{t('Open current report')}</AppButton>}
      {versions.length > 1 && <details className={styles.versionHistory}>
        <summary><HistoryOutlined aria-hidden="true" />{t('Version history')}<DownOutlined aria-hidden="true" /></summary>
        <ul className={styles.versionList}>
          {versions.map((version, position) => ({ version, number: position + 1 })).reverse().map(({ version, number }) => <li key={version.id}>
            {version.id === report.id ? <strong aria-current="true">{t('Report version')} {number}</strong> :
              <Link href={reportPath(projectId, version.id)}>{t('Report version')} {number}</Link>}
            <time dateTime={version.createdAt}>{date.format(new Date(version.createdAt))}</time>
          </li>)}
        </ul>
      </details>}
    </header>
    <div className={styles.grid}>
      <details className={styles.navigation}>
        <summary><UnorderedListOutlined aria-hidden="true" />{t('Jump to a section')}<DownOutlined aria-hidden="true" /></summary>
        <ReportNavigation t={t} fragment={fragment} />
      </details>
      <div className={styles.desktopNavigation}><ReportNavigation t={t} fragment={fragment} /></div>
      <div className={styles.content}>
        <ReportSummary report={report} profile={profile} locale={locale} />
        <section className={styles.overview} aria-labelledby="overview">
          <h2 id="overview" tabIndex={-1}>{t('Business Overview')}</h2>
          {savedProfile ? <>
            <dl>
              {summary.length > 92 && <div><dt>{t('Idea summary — founder statement')}</dt><dd>{savedProfile.summary}</dd></div>}
              <div><dt>{t('Problem to solve — founder statement')}</dt><dd>{t(savedProfile.problem)}</dd></div>
              {savedProfile.researchFocus && <div><dt>{t('Research focus and constraints')}</dt><dd className={styles.researchFocus}>{savedProfile.researchFocus}</dd></div>}
            </dl>
            <details><summary>{t('Business Hypotheses')}</summary><ul>{savedProfile.assumptions.map((value,index) => <li key={index}>{t(value)}</li>)}</ul></details>
          </> : <p className="empty">{t('The saved business profile is unavailable. The report snapshot is preserved below.')}</p>}
        </section>
        <ReportView report={report} index={index} locale={locale} />
      </div>
    </div>
  </div>;
}

const reportSections = [
  ['decision-summary', 'Summary', FileTextOutlined],
  ['overview', 'Business Overview', ProfileOutlined],
  ['report-evidence', 'Evidence and gaps', FolderOpenOutlined],
  ['report-actions', 'Validation plan', UnorderedListOutlined],
] as const;

function ReportNavigation({ t, fragment }: { t: (text: string) => string; fragment: string }) {
  const active = fragment.startsWith('action-') ? 'report-actions'
    : /^(evidence-|finding-)/.test(fragment) ? 'report-evidence' : fragment || 'decision-summary';
  return <nav aria-label={t('Report navigation')}>
    <p>{t('On this page')}</p>
    {reportSections.map(([id, label, Icon]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined} onClick={event => {
      event.currentTarget.closest('details')?.removeAttribute('open');
    }}><Icon aria-hidden="true" />{t(label)}</a>)}
  </nav>;
}
