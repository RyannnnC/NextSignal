import type { ReactNode } from 'react';
import styles from './auth-panel.module.css';

export function AuthPanel({ title, description, children, footer }: {
  title: string;
  description: string | undefined;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return <div className={styles.layout}>
    <section aria-labelledby="auth-title" className={styles.panel}>
      <header className={styles.heading}>
        <h1 id="auth-title">{title}</h1>
        {description && <p>{description}</p>}
      </header>
      {children}
      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  </div>;
}
