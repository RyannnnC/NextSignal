'use client';

import { AppButton } from './app-button';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Empty, Tag } from 'antd';
import { z } from 'zod';
import { ProjectView, SessionView } from '@nextsignal/contracts';
import { api, ClientApiError, requestAuth } from '../../lib/client-api';
import { activeRunStatuses, currentReportPath } from '../../lib/report-presentation';
import { useLanguage } from './site-shell';
import { LoadingState, UiAlert } from './ui-feedback';
import styles from './account-reports.module.css';

const IdList = z.object({ ids: z.array(z.uuid()) });
const pageSize = 6;

/** 使用既有 fixture 会话接口登录，并回到已校验的站内路径。 */
export function FixtureSignIn({ returnTo }: { returnTo: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const account = new FormData(event.currentTarget).get('account');
    setBusy(true); setError(false);
    try {
      SessionView.parse(await api('session', 'POST', { account }));
      router.replace(returnTo);
    } catch { setError(true); setBusy(false); }
  }
  return <div className="flow-layout">
    <div><h1>{t('Local fixture sign in')}</h1><p>{t('These test identities have no password. This mode must stay on your own computer.')}</p></div>
    <section className="flow-form" aria-label={t('Local fixture sign in')}>
      {error && <UiAlert type="error" title={t('Could not sign in. Try again.')} />}
      <form onSubmit={signIn}>
        <label htmlFor="account">{t('Fixture account')}</label>
        <select id="account" name="account"><option value="alice">Alice</option><option value="bob">Bob</option></select>
        <div className={styles.fixtureActions}><AppButton htmlType="submit" appearance="primary" loading={busy} disabled={busy}>{t('Sign in locally')}</AppButton></div>
      </form>
    </section>
  </div>;
}

/** 使用原有私有 API 分页展示项目与报告。 */
export function AccountPage({ history }: { history: boolean }) {
  const { t, locale, realAuth } = useLanguage();
  const router = useRouter();
  const [session, setSession] = useState<z.infer<typeof SessionView>>();
  const [ids, setIds] = useState<string[]>([]);
  const [projects, setProjects] = useState<ProjectView[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    void (async () => {
      const identity = SessionView.parse(await api('session'));
      const keys = history ? IdList.parse(await api('projects')).ids : [];
      const entries = await Promise.all(keys.slice(page * pageSize, (page + 1) * pageSize).map(async id => {
        try { return ProjectView.parse(await api(`projects/${id}`)); }
        catch (failure) {
          if (failure instanceof ClientApiError && failure.status === 404) return null;
          throw failure;
        }
      }));
      if (active) { setSession(identity); setIds(keys); setProjects(entries.filter(entry => entry !== null)); }
    })().catch(failure => {
      if (!active) return;
      setSession(undefined); setProjects([]);
      setError(!(failure instanceof ClientApiError && failure.status === 401));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [history, page]);
  return <div className={history ? styles.layout : 'flow-layout'}>
    <div><h1>{t(history ? 'My reports' : 'Account')}</h1><p>{t(history ? 'Reopen a private report or continue a saved project.' : realAuth ? 'Manage your account and private reports.' : 'Manage your local preview session.')}</p></div>
    <div className="flow-content">
    {loading && <LoadingState label={t('Loading project…')} />}
    {error && <UiAlert type="error" title={t('Request failed')} />}
    {notice && <UiAlert type="success" title={t(notice)} />}
    {!loading && !session && !error && <AppButton appearance="primary" href={history ? '/auth/sign-in?next=%2Faccount%2Freports' : '/auth/sign-in'}>{t(realAuth ? 'Sign In' : 'Sign in locally')}</AppButton>}
    {session && !history && <section className="flow-form">
      <p>{t(session.email ? 'Email' : 'Fixture account')}: <strong>{session.account}</strong></p>
      {session.email && <Tag color={session.verified ? 'success' : 'warning'}>{t(session.verified ? 'Email verified' : 'Verification required')}</Tag>}
      <div className={`button-pair ${styles.accountActions}`}><AppButton appearance="primary" href="/account/reports">{t('My reports')}</AppButton>
        <AppButton loading={signingOut} disabled={signingOut} onClick={async () => {
          setSigningOut(true);
          setError(false);
          try {
            if (session.email) {
              if (!(await requestAuth({ action: 'sign-out' })).ok) throw new Error('Sign out failed');
            } else await api('session', 'DELETE');
            router.replace('/auth/sign-in'); router.refresh();
          }
          catch { setError(true); setSigningOut(false); }
        }}>{t(signingOut ? 'Signing out…' : 'Sign out')}</AppButton>
      </div>
    </section>}
    {session && history && !loading && <section className={styles.list} aria-label={t('My reports')}>
      {ids.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('No projects yet.')}>
        <AppButton appearance="primary" href="/validate">{t('Validate My Idea')}</AppButton>
      </Empty>}
      {projects.map(project => {
        const latest = project.reports.at(-1);
        const profile = project.profiles.at(-1)?.content;
        const run = project.runs.at(-1);
        const updating = run && activeRunStatuses.has(run.status);
        return <article className={`history-row ${styles.row}`} key={project.id}>
          <div className={styles.rowHeader}>
            <div>
              <h2>{profile?.summary || t('Open project')}</h2>
              <p className={styles.meta}>
                <span>{profile?.targetRegion || profile?.geography.state || t('Australia')}</span>
                {latest && <time dateTime={latest.createdAt}>{t('Report saved')} · {new Intl.DateTimeFormat(locale === 'en' ? 'en-AU' : locale, { dateStyle: 'medium' }).format(new Date(latest.createdAt))}</time>}
              </p>
              {updating && <Tag color="processing">{t(latest ? 'Report update in progress' : 'Generating your report')}</Tag>}
              {!latest && !updating && <p className={styles.meta}>{t('No report yet')}</p>}
            </div>
            <AppButton appearance="primary" href={latest ? currentReportPath(project.id) : `/validate/${project.id}/review`}>
              {t(latest ? 'Open current report' : 'Open project')}
            </AppButton>
          </div>
          <div className={styles.projectActions}>
            {latest && <AppButton appearance="text" href={`/validate/${project.id}/review`}>{t('Open project')}</AppButton>}
            <AppButton appearance="danger" onClick={async () => {
            if (!window.confirm(t('Delete this project and all its reports?'))) return;
            try {
              await api(`projects/${project.id}`, 'DELETE');
              setNotice('Project input, versions, runs and reports deleted from the local database.');
              setProjects(entries => entries.filter(entry => entry.id !== project.id));
              setIds(keys => keys.filter(id => id !== project.id));
              if (projects.length === 1 && page > 0) setPage(page - 1);
            } catch { setError(true); }
            }}>{t('Delete project and reports')}</AppButton>
          </div>
        </article>;
      })}
      {ids.length > pageSize && <div className="button-row">
        <AppButton disabled={page === 0} onClick={() => setPage(page - 1)}>{t('Previous page')}</AppButton>
        <AppButton disabled={(page + 1) * pageSize >= ids.length} onClick={() => setPage(page + 1)}>{t('Next page')}</AppButton>
      </div>}
    </section>}
    </div>
  </div>;
}
