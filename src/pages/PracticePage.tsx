import { Link, useLocation } from 'react-router-dom';
import styles from '../app/App.module.css';
import { IntervalExperience } from '../features/intervals/IntervalExperience';
export function PracticePage() {
  const { search } = useLocation();
  return (
    <section aria-labelledby="page-title">
      <div className={styles.practiceTitle}>
        <h1 id="page-title">Praticar</h1>
        <Link to={'/praticar/diagnostico' + search}>
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4" />
          </svg>{' '}
          Diagnóstico de áudio
        </Link>
      </div>
      <IntervalExperience practice />
    </section>
  );
}
