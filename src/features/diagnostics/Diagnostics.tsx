import { Link, useLocation } from 'react-router-dom';
import { useInstrument } from './useInstrument';
import { db, initialGate, type Snapshot } from './measurements';
import styles from './Diagnostics.module.css';

const messages = {
  quiet: 'Aguardando sinal',
  collecting: 'Analisando o sinal',
  confirming: 'Confirmando a nota',
  pitch: 'Nota confirmada',
  clipped: 'Saturação · reduza o ganho',
  invalid: 'Bloco de áudio inválido',
  gap: 'Falha na captura',
  aperiodic: 'Sinal sem altura definida',
  'weak-fundamental': 'Frequência fundamental fraca',
  'off-center': 'Altura fora da faixa de leitura',
};
const format = (n: number) => n.toFixed(1).replace('.', ',');
const volume = (level: number) => (level > 0 ? db(level) : '−∞') + ' dBFS';
function Gauge({ pitch }: { pitch: Snapshot['pitch'] }) {
  const angle = (pitch?.cents ?? 0) * 1.4;
  return (
    <div className={styles.gauge}>
      <svg viewBox="0 0 380 181" aria-hidden="true">
        <path
          d="M 28 167 A 166 166 0 0 1 352 167"
          stroke="#35485b"
          fill="none"
          strokeWidth="2"
        />
        {Array.from({ length: 51 }, (_, i) => {
          const major = i % 5 === 0;
          return (
            <path
              key={i}
              d={`M 190 39 v ${major ? 15 : 7}`}
              stroke={
                Math.abs(i - 25) <= 2
                  ? '#77dbc2'
                  : major
                    ? '#e2bd92'
                    : '#728396'
              }
              strokeWidth={major ? 2 : 1.3}
              transform={`rotate(${(i - 25) * 2.8} 190 203)`}
            />
          );
        })}
        <g fill="#c0cedb" fontSize="13" textAnchor="middle">
          <text x="16" y="143">
            −50
          </text>
          <text x="364" y="143">
            +50
          </text>
          <text x="190" y="23">
            0
          </text>
        </g>
        {pitch && (
          <path
            transform={`rotate(${angle} 190 203)`}
            fill="#fff3d8"
            d="M 185 32 L 195 32 L 190 67 Z"
          />
        )}
      </svg>
      <div className={styles.pitch} aria-live="polite" aria-atomic="true">
        {pitch?.name ?? '—'}
      </div>
      <div className={styles.frequency}>
        {pitch
          ? `${format(pitch.hz)} Hz  ·  ${pitch.cents > 0 ? '+' : ''}${pitch.cents} cents`
          : 'Sem nota'}
      </div>
    </div>
  );
}

export default function Diagnostics() {
  const { search } = useLocation();
  const {
    phase,
    devices,
    device,
    setDevice,
    channel,
    setChannel,
    available,
    error,
    route,
    snapshot,
    calibration,
    progress,
    start,
    stop,
    calibrate,
  } = useInstrument();
  const active = phase !== 'idle',
    running = phase === 'live',
    busy = phase === 'calibrating';
  const status = {
    idle: 'Desconectado',
    listing: 'Procurando entradas',
    connecting: 'Conectando',
    live: 'Entrada ativa',
    calibrating: 'Calibrando',
  }[phase];
  const level = snapshot?.status === 'clipped' ? 1 : (snapshot?.level ?? 0);
  const gate = calibration?.gate ?? initialGate;
  const percentage = (level: number) =>
    Math.min(100, Math.max(0, 100 + db(level) / 0.72));
  const state = busy
    ? 'Medindo o ruído de fundo'
    : !running
      ? 'Monitor em espera'
      : snapshot
        ? messages[snapshot.status]
        : 'Aguardando sinal';
  const hint = !available
    ? 'Use um navegador com acesso ao áudio em HTTPS ou localhost. O treino manual continua disponível.'
    : busy
      ? 'Mantenha as cordas abafadas por três segundos.'
      : running
        ? calibration
          ? 'Toque uma nota por vez. Abafe as cordas entre palhetadas.'
          : 'Abafe as cordas e calibre o ruído antes de tocar.'
        : phase === 'listing'
          ? 'Se o navegador pedir acesso ao microfone, permita para identificar as entradas.'
          : phase === 'connecting'
            ? 'Aguarde a autorização de áudio do navegador.'
            : devices.length
              ? 'Selecione sua interface e o canal da guitarra. Use um timbre limpo.'
              : 'Conecte a interface por USB. Permita o acesso ao microfone para listar as entradas.';
  return (
    <section className={styles.page} aria-labelledby="diag-title">
      <Link className={styles.back} to={'/praticar' + search}>
        ← Voltar ao treino
      </Link>
      <div className={styles.heading}>
        <h1 id="diag-title">Diagnóstico de áudio</h1>
        <span className={styles.badge} data-active={!!route} role="status">
          {status}
        </span>
      </div>
      <p className={styles.intro}>
        Ajuste a entrada da guitarra e confira cada nota sem pontuação.
      </p>
      <div className={styles.console} data-ready={!!calibration}>
        <div className={styles.setup}>
          <h2>Entrada de áudio</h2>
          <label>
            Interface
            <select
              value={device}
              disabled={active || !devices.length}
              onChange={(e) => setDevice(e.target.value)}
            >
              {!devices.length && (
                <option value="">Nenhuma entrada listada</option>
              )}
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Canal
            <select
              value={channel}
              disabled={active}
              onChange={(e) => setChannel(Number(e.target.value))}
            >
              <option value="0">1 · Mono / Esquerdo</option>
              <option value="1">2 · Direito</option>
            </select>
          </label>
          {route && (
            <div className={styles.route}>
              Análise a {format(route.clockRate / 1000)} kHz{' '}
              {route.channels === 1
                ? '· Mono'
                : route.channels === 2
                  ? '· Estéreo'
                  : ''}
              {route.inputRate && route.inputRate !== route.clockRate && (
                <div>Entrada a {format(route.inputRate / 1000)} kHz</div>
              )}
              {!route.processingVerified && (
                <div>Processamento de voz não verificado.</div>
              )}
              {route.clockRate > 48000 && (
                <div>Em caso de falhas, teste 44,1 ou 48 kHz.</div>
              )}
            </div>
          )}
          <p className={styles.tip} aria-live="polite">
            {hint}
          </p>
          {error && (
            <p role="alert" className={styles.warning}>
              {error}
            </p>
          )}
          {!active && (
            <>
              <button
                className={styles.primary}
                disabled={!available}
                onClick={() => start(device ? 'connecting' : 'listing')}
              >
                {device ? 'Conectar guitarra' : 'Listar entradas'}
              </button>
              {device && (
                <button
                  className={styles.secondary}
                  onClick={() => start('listing')}
                >
                  Atualizar entradas
                </button>
              )}
            </>
          )}
          {running && (
            <button className={styles.primary} onClick={calibrate}>
              {calibration ? 'Recalibrar' : 'Calibrar ruído'} · 3 s
            </button>
          )}
          {busy && (
            <progress aria-label="Calibração" value={progress} max={1} />
          )}
          {active && (
            <button className={styles.secondary} onClick={() => stop()}>
              {route ? 'Desconectar' : 'Cancelar'}
            </button>
          )}
        </div>
        <div className={styles.monitor}>
          <div className={styles.label}>Nota atual</div>
          <Gauge pitch={snapshot?.pitch ?? null} />
          <div className={styles.state} data-ok={!!snapshot?.pitch}>
            {state}
          </div>
          <div className={styles.meterHead}>
            <span>Nível de entrada</span>
            <strong>{running ? volume(level) : '— dBFS'}</strong>
          </div>
          <div
            className={styles.meter}
            role="meter"
            aria-label="Nível de entrada"
            aria-valuemin={-72}
            aria-valuemax={0}
            aria-valuenow={Math.max(-72, db(level))}
            aria-valuetext={running ? volume(level) : 'Inativo'}
          >
            <div
              style={{
                clipPath: 'inset(0 ' + (100 - percentage(level)) + '% 0 0)',
              }}
            />
            {running && <i style={{ left: percentage(gate) + '%' }} />}
          </div>
          <div className={styles.scale} aria-hidden="true">
            {['−72', '−60', '−48', '−36', '−24', '−12', '0'].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
          <div className={styles.stats}>
            <div>
              Ruído medido
              <strong>{calibration ? volume(calibration.floor) : '—'}</strong>
            </div>
            <div>
              Limiar<strong>{running ? volume(gate) : '—'}</strong>
            </div>
            <div>
              Nota estável há
              <strong>
                {snapshot?.pitch ? snapshot.pitch.ms + ' ms' : '—'}
              </strong>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.log}>
        <h2>Esta sessão</h2>
        <dl>
          {Object.entries({
            'Última nota': snapshot?.last ?? '—',
            Palhetadas: snapshot?.attempts ?? 0,
            Inconclusivas: snapshot?.uncertain ?? 0,
            'Blocos saturados': snapshot?.clips ?? 0,
            Lacunas: snapshot?.gaps ?? 0,
          }).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p>
          {snapshot?.gaps
            ? 'Houve falhas na captura. Reconecte antes de avaliar a precisão.'
            : snapshot?.clips
              ? 'O sinal saturou. Reduza o ganho da interface e calibre novamente.'
              : 'Use fones e desligue o Loopback da interface para evitar que a guia volte pela entrada.'}
        </p>
      </div>
      <p className={styles.privacy}>
        O áudio é analisado neste dispositivo, sem gravação ou envio. Ao sair
        desta tela, a captura é encerrada.
      </p>
    </section>
  );
}
