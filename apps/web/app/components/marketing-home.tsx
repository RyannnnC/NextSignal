'use client';

import { AppButton } from './app-button';
import { ArrowRightOutlined, BulbOutlined, FileTextOutlined, RiseOutlined } from '@ant-design/icons';
import { BorderBeam, Card, Steps, Tag } from 'antd';
import Link from 'next/link';
import { homeHeadline } from '../../lib/i18n';
import { publicExample } from '../../lib/public-example';
import { services } from '../../lib/services';
import { EvidencePreview } from './evidence-preview';
import { useLanguage } from './site-shell';
import { UiAlert } from './ui-feedback';
import styles from './marketing-home.module.css';

const steps = [
  ['Describe your idea', 'Say what you want to offer and who it could help.'],
  ['Review your profile', 'Confirm the customer, problem and market before generating a report.'],
  ['Choose what to test', 'Use the report to pick a practical validation experiment.'],
] as const;

const paths = [
  { icon: BulbOutlined, name: 'Validate My Idea', status: 'Preview available', description: 'Find the assumptions to test before you launch.', action: 'Start a preview', href: '/validate' },
  { icon: RiseOutlined, name: 'Grow My Business', status: 'Planned', description: 'Explore what future website and growth research would cover.', action: 'See what’s planned', href: '/grow' },
] as const;

/** 展示首页的产品入口、公开示例和服务状态。 */
export function MarketingHome() {
  const { t, locale } = useLanguage();
  const numbers = new Intl.NumberFormat(locale === 'en' ? 'en-AU' : 'zh-CN');
  return <>
    <div className={styles.hero}>
      <div className={styles.heroInner}>
        <div>
          <h1>{t(homeHeadline[0])} <span>{t(homeHeadline[1])}</span></h1>
          <p className={styles.lead}>{t('Practical research for Australian founders and small businesses. See what the evidence supports and what to check next.')}</p>
          <div className={`button-pair ${styles.actions}`}>
            <AppButton appearance="bright" size="large" href="/validate" icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end">{t('Validate my idea')}</AppButton>
            <AppButton appearance="inverse" size="large" href="/example-report" icon={<FileTextOutlined aria-hidden="true" />} iconPlacement="end">{t('See example report')}</AppButton>
          </div>
          <p className={styles.heroNotice}>{t('Free local preview · Research is simulated')}</p>
        </div>
        <aside id="research" className={styles.preview} aria-labelledby="hero-example">
          <div className={styles.previewHeader}>
            <strong><FileTextOutlined aria-hidden="true" /> {t('Example report')}</strong>
          </div>
          <div className={styles.previewBody}>
            <h2 id="hero-example">{t(publicExample.title)}</h2>
            <EvidencePreview kind="statistic" label={t('Published statistic')} summary={<>
              <span className={styles.number}>{numbers.format(publicExample.population)}</span> {t('residents · Haymarket, NSW · ABS 2021 Census')}
            </>} />
            <EvidencePreview kind="hypothesis" label={t('Hypothesis to test')} summary={t(publicExample.hypothesis)} />
            <EvidencePreview kind="action" label={t('Suggested first test')} summary={t(publicExample.firstTest)} />
            <Link className={styles.textLink} href="/example-report">{t('Open full example')} <ArrowRightOutlined aria-hidden="true" /></Link>
          </div>
        </aside>
      </div>
    </div>

    <section className={styles.paths} aria-labelledby="products-heading">
      <div className={styles.inner}>
        <h2 id="products-heading">{t('Where are you starting?')}</h2>
        <div className={styles.products}>
          {paths.map(({ icon: Icon, name, status, description, action, href }) => <article key={href} className={styles.pathCard}>
            <span className={styles.pathIcon}><Icon aria-hidden="true" /></span>
            <div>
              <div className={styles.pathHeading}><h3>{t(name)}</h3><Tag variant="filled" color={status === 'Planned' ? 'default' : 'success'}>{t(status)}</Tag></div>
              <p>{t(description)}</p>
              <Link className={styles.textLink} href={href}>{t(action)} <ArrowRightOutlined aria-hidden="true" /></Link>
            </div>
          </article>)}
        </div>
      </div>
    </section>

    <section className={styles.stepsBand} aria-labelledby="how-it-works">
      <div className={styles.inner}>
        <h2 id="how-it-works">{t('From idea to first test')}</h2>
        <Steps current={-1}
          styles={{
            itemTitle: { color: 'var(--ns-text)', fontWeight: 600 },
            itemContent: { color: 'var(--ns-text-secondary)' },
            itemIcon: { background: 'var(--ns-brand-mint)', color: 'var(--ns-brand-ink)' },
          }}
          items={steps.map(([title, description]) => ({ title: t(title), content: t(description) }))} />
      </div>
    </section>

    <section id="pricing" className={styles.pricingBand} aria-labelledby="pricing-heading">
      <div className={styles.inner}>
        <div className={styles.pricingIntro}>
          <h2 id="pricing-heading">{t('Pricing & Services')}</h2>
          <p>{t('The local preview is free. Prices shown are proposals for planned services.')}</p>
        </div>
        <div id="service-plans" className={styles.pricing}>
          {services.map(service => {
            const featured = service.status === 'fixture';
            const card = <Card classNames={{ root: featured ? (styles.featuredService ?? '') : '', body: styles.serviceBody ?? '' }}>
              <h3 id={`service-${service.id}`}>{t(service.name)}</h3>
              <Tag variant="filled" color={featured ? 'success' : 'default'}>{t(featured ? 'Free preview' : 'Planned — not available')}</Tag>
              <p className={styles.price}>
                {service.amount === null ? <strong className={styles.quote}>{t('Quote planned')}</strong> :
                  <><strong>A${numbers.format(service.amount)}</strong>{service.perReport && <small>{t('/ report')}</small>}</>}
              </p>
              <ul>{service.features.map(feature => <li key={feature}>{t(feature)}</li>)}</ul>
              <AppButton className={styles.serviceAction} appearance={featured ? 'primary' : 'text'} href={service.href}
                icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end">
                {t(service.id === 'free' ? 'Try the free preview' : service.id === 'expert' ? 'View service status' : 'See what’s planned')}
              </AppButton>
            </Card>;
            return <article className={styles.service} key={service.id} aria-labelledby={`service-${service.id}`}>
              {featured ? <BorderBeam className={styles.pricingBeam ?? ''} color="var(--ns-primary-hover)" duration={5} lineWidth={3} size={104} outset={0}>{card}</BorderBeam> : card}
            </article>;
          })}
        </div>
        <div className={styles.serviceNotes}>
          <div id="idea-scope">
            <h3>{t('What the idea report would cover')}</h3>
            <p>{t('We plan to add search data and business comparisons. You can try the sample report today.')}</p>
          </div>
          <div id="expert-status">
            <h3>{t('Expert service status')}</h3>
            <p>{t('Expert help is planned. Bookings are closed.')}</p>
          </div>
        </div>
      </div>
    </section>
  </>;
}


/** 介绍后续增长研究范围，当前页面不收集网站地址。 */
export function GrowthScope() {
  const {t} = useLanguage();
  return <div className="workspace"><h1>{t('Grow My Business')}</h1><UiAlert title={t('Planned — not available')} />
    <section><h2>{t('Planned growth research')}</h2><ul>{services.find(service=>service.id==='growth-report')!.features.map(feature=><li key={feature}>{t(feature)}</li>)}</ul><p>{t('There is no website crawler, SEO/GEO analysis or live growth report in this version. No URL is collected or fetched.')}</p></section>
    <AppButton appearance="primary" href="/validate">{t('Try the free preview')}</AppButton><p><Link href="/#pricing">{t('Pricing & Services')}</Link></p>
  </div>;
}
