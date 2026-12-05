'use client';

import { AppButton } from './components/app-button';
import { useEffect, useRef, useState, type ComponentRef, type FormEvent } from 'react';
import { z } from 'zod';
import { CreateProject, FIXTURE_NOTICE, Id, LOCAL_AUTH_NOTICE, LOCAL_OPPORTUNITY_EXAMPLE, LocalOpportunityInput, STAGING_AUTH_NOTICE, SYDNEY_REFERENCE_IDEA, SydneyAreaId } from '@nextsignal/contracts';
import { ArrowRightOutlined, BulbOutlined, LockOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Checkbox, Input, Tooltip } from 'antd';
import { useRouter } from 'next/navigation';
import { useLanguage } from './components/site-shell';
import { api, ClientApiError } from '../lib/client-api';
import { LocalOpportunityFields } from './components/local-opportunity-fields';
import { LoadingState, UiAlert } from './components/ui-feedback';
import styles from './idea-entry.module.css';

const IdResponse = z.object({ id: Id }).strict();
const defaultOpportunity: LocalOpportunityInput = { category: 'computer_repair', primaryMarket: 'sydney-nsw', areaIds: ['haymarket'] };

const Draft = z.object({
  expires: z.number(), idea: z.string().max(3000), consent: z.boolean(),
  opportunity: LocalOpportunityInput.extend({ areaIds: z.array(SydneyAreaId).max(3), budgetAud: z.number().optional() }).nullable(),
  targetCustomer: z.string().max(500),
  targetRegion: z.string().max(300).default(''), budgetAud: z.string().default(''),
});
const SubmittedDraft = z.object({ expires: z.number(), input: CreateProject });
const draftKey = 'nextsignal-fixture-draft';
const draftLifetime = 15 * 60_000;

/** 让输入框和可用键盘、触屏打开的提示共用同一条说明。 */
function OptionalFieldLabel({ id, label, help, helpLabel }: {
  id: string; label: string; help: string; helpLabel: string;
}) {
  const [open, setOpen] = useState(false);
  return <div className={styles.fieldLabel}>
    <label htmlFor={id}>{label}</label>
    <span id={`${id}-help`} hidden>{help}</span>
    <Tooltip title={help} trigger={['hover', 'focus', 'click']} open={open} onOpenChange={setOpen}>
      <AppButton appearance="icon" className={styles.fieldHelp} aria-label={helpLabel}
        onClick={() => setOpen(true)} onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
        <QuestionCircleOutlined aria-hidden="true" />
      </AppButton>
    </Tooltip>
  </div>;
}

/** 渲染创意表单；只有用户同意时才在当前标签页临时保留待提交资料。 */
export function IdeaEntry() {
  const { t, realAuth, hostedPreview } = useLanguage();
  const router = useRouter();
  const ideaInput = useRef<ComponentRef<typeof Input.TextArea>>(null);
  const submission = useRef<{ fields: string; key: string }>(null);
  const [idea, setIdea] = useState('');
  const [consent, setConsent] = useState(false);
  const [opportunity, setOpportunity] = useState<LocalOpportunityInput | null>(null);
  const [targetCustomer, setTargetCustomer] = useState('');
  const [targetRegion, setTargetRegion] = useState('');
  const [budgetAud, setBudgetAud] = useState('');
  const [expires, setExpires] = useState<number>();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const value: unknown = JSON.parse(raw);
        const draft = Draft.safeParse(value);
        const prior = SubmittedDraft.safeParse(value);
        const submitted = prior.success ? prior.data : undefined;
        const { targetCustomer: customer = '', ...comparison } = submitted?.input.localOpportunity ?? {};
        const saved = draft.success ? draft.data : submitted && {
          expires: submitted.expires, idea: submitted.input.idea, consent: submitted.input.processingConsent,
          opportunity: submitted.input.localOpportunity ? LocalOpportunityInput.parse(comparison) : null, targetCustomer: submitted.input.targetCustomer ?? customer,
          targetRegion: submitted.input.targetRegion ?? '', budgetAud: submitted.input.budgetAud === undefined ? '' : String(submitted.input.budgetAud),
        };
        if (saved && saved.expires > Date.now()) {
          setExpires(saved.expires);
          setIdea(saved.idea);
          setConsent(saved.consent);
          setOpportunity(saved.opportunity);
          setTargetCustomer(saved.targetCustomer);
          setTargetRegion(saved.targetRegion);
          setBudgetAud(saved.budgetAud);
        } else {
          sessionStorage.removeItem(draftKey);
        }
      }
    } catch { /* Unavailable storage does not prevent a new draft. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      if (expires && expires > Date.now()) {
        sessionStorage.setItem(draftKey, JSON.stringify({ expires, idea, consent, opportunity, targetCustomer, targetRegion, budgetAud }));
      } else sessionStorage.removeItem(draftKey);
    } catch {
      if (expires) { setExpires(undefined); setError('Could not keep this draft.'); }
    }
  }, [ready, expires, idea, consent, opportunity, targetCustomer, targetRegion, budgetAud]);

  useEffect(() => {
    if (!expires) return;
    const timer = window.setTimeout(() => setExpires(undefined), Math.max(0, expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expires]);

  /** 放弃草稿并同步清除当前标签页与表单中的私有内容。 */
  function discard() {
    setExpires(undefined);
    setIdea('');
    setConsent(false);
    setOpportunity(null);
    setTargetCustomer('');
    setTargetRegion('');
    setBudgetAud('');
    setError('');
    submission.current = null;
    ideaInput.current?.focus();
  }

  /** 按现有服务端契约提交项目，未登录时转到独立登录页。 */
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const fields = {
        idea, geography: { country: 'AU', granularity: 'national' },
        processingConsent: consent, noticeVersion: hostedPreview ? 'hosted-staging-preview-v1' : realAuth ? 'local-auth-preview-v1' : 'local-fixture-v1',
        marketingOptIn: false,
        targetCustomer: targetCustomer.trim() || undefined,
        targetRegion: targetRegion.trim() || undefined,
        budgetAud: budgetAud === '' ? undefined : Number(budgetAud),
        ...(opportunity ? { localOpportunity: { ...opportunity, targetCustomer: targetCustomer.trim() } } : {}),
      };
      const serialized = JSON.stringify(fields);
      if (submission.current?.fields !== serialized) submission.current = { fields: serialized, key: crypto.randomUUID() };
      const input = CreateProject.parse({ ...fields, requestKey: submission.current.key });
      try {
        const { id } = IdResponse.parse(await api('projects', 'POST', input));
        try { sessionStorage.removeItem(draftKey); } catch { /* Storage may be unavailable. */ }
        setExpires(undefined);
        router.push(`/validate/${id}/review`);
      } catch (failure) {
        if (!(failure instanceof ClientApiError) || failure.status !== 401) throw failure;
        router.push('/auth/sign-in?next=%2Fvalidate');
      }
    } catch { setError('Could not prepare your idea. Check the form and try again.'); }
    finally { setBusy(false); }
  }

  function loadExample(comparison: boolean) {
    setIdea(comparison ? LOCAL_OPPORTUNITY_EXAMPLE : SYDNEY_REFERENCE_IDEA);
    setTargetCustomer(comparison ? 'Students and young professionals' : '');
    setTargetRegion('');
    setBudgetAud('');
    setOpportunity(comparison ? { ...defaultOpportunity, areaIds: [...SydneyAreaId.options] } : null);
    ideaInput.current?.focus();
  }

  return <div className={styles.workspace}>
    <header className={styles.heading}>
      <h1>{t('Validate My Idea')}</h1>
    </header>
    <aside className={styles.guide} aria-labelledby="idea-guide">
      <BulbOutlined aria-hidden="true" className={styles.bulb} />
      <h2 id="idea-guide">{t('Idea example')}</h2>
      <blockquote>{t('I want to offer same-day laptop repairs to Sydney students who need their computers for class.')}</blockquote>
      <AppButton icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end" disabled={!ready || busy} onClick={() => loadExample(false)}>{t('Load example')}</AppButton>
      <div><AppButton appearance="text" disabled={!ready || busy} onClick={() => loadExample(true)}>{t('Load three-area comparison example')}</AppButton></div>
    </aside>
    <section className={styles.panel} aria-label={t('Describe')}>
      <p className={styles.privacy}><LockOutlined aria-hidden="true" /> {t(hostedPreview ? 'Private hosted test preview. Use a test idea.' : 'Private local preview. Use a test idea.')}</p>
      {error && <UiAlert type="error" title={t(error)} />}
      {ready ? <form onSubmit={create} aria-busy={busy}>
        <label className={styles.ideaLabel} htmlFor="idea">{t('Test business idea')}</label>
        <Input.TextArea ref={ideaInput} id="idea" name="idea" rows={4} minLength={10} maxLength={3000} required value={idea} onChange={event => setIdea(event.target.value)} placeholder={t('What would you offer, and what problem would it solve?')} />
        <fieldset className={styles.context}>
          <legend>{t('Optional details')}</legend>
          <div className={styles.contextFields}>
            <div>
              <OptionalFieldLabel id="target-customer" label={t('Target customers')} helpLabel={t('Help with target customers')}
                help={t('Leave blank to keep your audience open. The Sydney example uses its sample audience.')} />
              <Input size="large" id="target-customer" aria-describedby="target-customer-help" maxLength={500}
                value={targetCustomer} onChange={event => setTargetCustomer(event.target.value)} placeholder={t('e.g. University students')} />
            </div>
            <div>
              <OptionalFieldLabel id="target-region" label={t('Target region')} helpLabel={t('Help with target region')}
                help={t('Leave blank for an Australia-wide scope. Sydney examples keep their local scope.')} />
              <Input size="large" id="target-region" aria-describedby="target-region-help" maxLength={300}
                value={targetRegion} onChange={event => setTargetRegion(event.target.value)} placeholder={t('e.g. Greater Sydney')} />
            </div>
            <div>
              <OptionalFieldLabel id="project-budget" label={t('Project budget (AUD)')} helpLabel={t('Help with project budget')}
                help={t('If you leave this blank, the report suggests how to estimate the cost of a small trial.')} />
              <Input size="large" id="project-budget" aria-describedby="project-budget-help" type="number" min="0"
                max={Number.MAX_SAFE_INTEGER} step="0.01" value={budgetAud} placeholder={t('Not decided yet')}
                onChange={event => {
                  const value = event.target.value;
                  setBudgetAud(value);
                  if (opportunity) setOpportunity({ ...opportunity, budgetAud: value === '' ? undefined : Number(value) });
                }} />
            </div>
          </div>
        </fieldset>
        {opportunity && <fieldset className={styles.comparison}>
          <legend>{t('Sydney repair comparison options')}</legend>
          <LocalOpportunityFields value={opportunity} onChange={value => {
            setOpportunity(value);
            setBudgetAud(value.budgetAud === undefined ? '' : String(value.budgetAud));
          }} prefix="draft" />
          <AppButton onClick={() => setOpportunity(null)}>{t('Remove Sydney comparison')}</AppButton>
        </fieldset>}
        <div className={styles.consent}>
          <details className={styles.notice}>
            <summary>{t('Processing notice')}</summary>
            <p id="processing-notice">{t(hostedPreview ? STAGING_AUTH_NOTICE : realAuth ? LOCAL_AUTH_NOTICE : FIXTURE_NOTICE)}</p>
            <p>{t('Market: Australia. The preview does not measure local demand.')}</p>
          </details>
          <Checkbox className="checkbox-label" name="consent" required checked={consent} onChange={event => setConsent(event.target.checked)}>{t(hostedPreview ? 'I understand the hosted test processing notice.' : 'I understand the local processing notice.')}</Checkbox>
        </div>
        <div className={styles.actions}>
          <AppButton htmlType="submit" appearance="primary" loading={busy} disabled={busy || opportunity?.areaIds.length === 0}
            icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end">{t(busy ? 'Creating project…' : 'Create project and review idea')}</AppButton>
          {expires && <AppButton onClick={discard} disabled={busy}>{t('Discard draft')}</AppButton>}
        </div>
        <details className={styles.draft}>
          <summary>{t('Need to pause?')}</summary>
          <Checkbox className="checkbox-label" name="saveDraft" checked={Boolean(expires)} onChange={event => setExpires(event.target.checked ? Date.now() + draftLifetime : undefined)}>{t('Keep this draft in this tab for 15 minutes.')}</Checkbox>
        </details>
      </form> : <LoadingState label={t('Loading project…')} />}
    </section>
  </div>;
}
