import { useCallback, useEffect, useRef, useState } from 'react';
import { useTuner } from './audio/useTuner';
import { Gauge } from './components/Gauge';
import { InstallDialog } from './components/InstallDialog';
import { LevelMeter } from './components/LevelMeter';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const MIN_REFERENCE = 415;
const MAX_REFERENCE = 445;
const IN_TUNE_CENTS = 5;
const IN_TUNE_STABLE_MS = 350;

function getAudioContextClass(): typeof AudioContext | undefined {
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

export default function App() {
  const [reference, setReference] = useState(440);
  const [showSettings, setShowSettings] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const settingsRef = useRef<HTMLElement | null>(null);
  const settingsButtonRef = useRef<HTMLButtonElement | null>(null);
  const { status, reading, level, error, start, stop } = useTuner(reference);

  const listening = status === 'listening';
  const inTune = reading !== null && Math.abs(reading.cents) <= IN_TUNE_CENTS;
  const [stableInTune, setStableInTune] = useState(false);

  useEffect(() => {
    if (!inTune) {
      setStableInTune(false);
      return;
    }
    const timer = window.setTimeout(() => setStableInTune(true), IN_TUNE_STABLE_MS);
    return () => window.clearTimeout(timer);
  }, [inTune, reading?.note, reading?.octave]);

  const changeReference = useCallback((delta: number) => {
    setReference((value) => Math.min(MAX_REFERENCE, Math.max(MIN_REFERENCE, value + delta)));
  }, []);

  const closeSettings = useCallback(() => {
    setShowSettings(false);
    settingsButtonRef.current?.focus();
  }, []);

  const closeInstall = useCallback(() => setShowInstall(false), []);

  useEffect(() => {
    if (!showSettings) return;

    settingsRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSettings();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeSettings, showSettings]);

  // Activa el micròfon sol en carregar. Si el navegador el té suspès fins a un
  // gest, l'escoltador de `useTuner` el reprendrà al primer toc.
  useEffect(() => {
    void start();
  }, [start]);

  // Si l'activació automàtica falla (permís o gest requerit), reintentem un sol
  // cop quan l'usuari toca la pantalla o prem una tecla.
  const autoRetriedRef = useRef(false);
  useEffect(() => {
    if (status !== 'error' || autoRetriedRef.current) return;

    const retry = () => {
      autoRetriedRef.current = true;
      void start();
    };

    window.addEventListener('pointerdown', retry, { once: true });
    window.addEventListener('keydown', retry, { once: true });
    return () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
    };
  }, [status, start]);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const toggleMicrophone = useCallback(() => {
    if (listening) {
      stop();
    } else {
      void start();
    }
  }, [listening, start, stop]);

  const playReferenceTone = useCallback(async () => {
    if (!reading) return;
    const AudioContextClass = getAudioContextClass();
    if (!AudioContextClass) return;

    const targetFrequency = reading.targetFrequency;
    const wasListening = listening;
    // Aturem el micròfon perquè no capti el to de referència (retroalimentació).
    if (wasListening) stop();

    const context = new AudioContextClass();
    const resumeMicrophone = () => {
      if (wasListening) void start();
    };

    try {
      await context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = targetFrequency;

      const now = context.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      gain.gain.setValueAtTime(0.18, now + 0.9);
      gain.gain.linearRampToValueAtTime(0, now + 1.15);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + 1.2);
      oscillator.addEventListener('ended', () => {
        void context.close();
        resumeMicrophone();
      });
    } catch {
      void context.close();
      resumeMicrophone();
    }
  }, [listening, reading, start, stop]);

  const install = useCallback(async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
    setShowInstall(false);
  }, [installEvent]);

  const noteLabel = reading ? `${reading.note}${reading.octave}` : '—';
  const centsLabel = reading
    ? `${reading.cents >= 0 ? '+' : ''}${reading.cents.toFixed(1)} ¢`
    : '—';
  const micLabel =
    status === 'starting'
      ? 'Activant el micròfon…'
      : listening
        ? 'Micròfon actiu'
        : 'Micròfon aturat';

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>Afinador</span>
        </div>
        <div className="topbar-actions">
          <a
            className="ghost icon-button"
            href={`${import.meta.env.BASE_URL}metronom/?from=tuner`}
            title="Obre el metrònom"
            aria-label="Obre el metrònom"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M9 5h6l3 16H6L9 5Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path
                d="M12 17V2M9.5 11h5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle cx="12" cy="17" r="1.2" fill="currentColor" />
            </svg>
          </a>
          <button className="ghost" onClick={() => setShowInstall(true)}>
            Instal·la
          </button>
          <button
            ref={settingsButtonRef}
            className="ghost"
            onClick={() => setShowSettings((value) => !value)}
            aria-expanded={showSettings}
            aria-controls="settings"
            title="Configuració"
          >
            A4 = {reference} Hz
          </button>
        </div>
      </header>

      {showInstall && (
        <InstallDialog
          onClose={closeInstall}
          onNativeInstall={installEvent ? () => void install() : undefined}
        />
      )}

      {showSettings && (
        <div className="modal-backdrop" onClick={closeSettings}>
          <section
            id="settings"
            ref={settingsRef}
            className="settings modal"
            role="dialog"
            aria-modal="true"
            aria-label="Configuració"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="settings-group">
              <label htmlFor="reference-value">Referència A4</label>
              <div className="stepper" role="group" aria-label="Referència A4">
                <button
                  className="stepper-button"
                  onClick={() => changeReference(-1)}
                  disabled={reference <= MIN_REFERENCE}
                  aria-label="Baixa la referència A4 un hertz"
                >
                  −
                </button>
                <output id="reference-value" className="stepper-value" aria-live="polite">
                  {reference} Hz
                </output>
                <button
                  className="stepper-button"
                  onClick={() => changeReference(1)}
                  disabled={reference >= MAX_REFERENCE}
                  aria-label="Apuja la referència A4 un hertz"
                >
                  +
                </button>
              </div>
              <p className="hint">
                El La central (A4) varia segons l’instrument i l’època. Ajusta’l d’1 en 1 Hz
                entre {MIN_REFERENCE} i {MAX_REFERENCE} Hz; 440 Hz és l’estàndard actual i 415 Hz
                s’usa sovint en música barroca.
              </p>
            </div>
            <button className="secondary modal-close" onClick={closeSettings}>
              Fet
            </button>
          </section>
        </div>
      )}

      <main className="stage">
        <div className="note-slot" aria-live="polite">
          <div className={`note${inTune ? ' in-tune' : ''}`}>
            {reading ? (
              <>
                <span className={`tune-dot${stableInTune ? ' on' : ''}`} aria-hidden="true" />
                <span className="note-name">{reading.note}</span>
                <span className="note-octave">{reading.octave}</span>
                <span className={`tune-dot${stableInTune ? ' on' : ''}`} aria-hidden="true" />
              </>
            ) : (
              <span className="note-placeholder">
                {status === 'starting'
                  ? 'Activant el micròfon…'
                  : listening
                    ? 'Toqueu una nota'
                    : 'Micròfon aturat'}
              </span>
            )}
          </div>
        </div>

        <div className={`cents${inTune ? ' in-tune' : ''}`}>{centsLabel}</div>

        <Gauge cents={reading?.cents ?? null} inTune={inTune} />

        <dl className="readout">
          <div>
            <dt>Detectat</dt>
            <dd>{reading ? `${reading.frequency.toFixed(1)} Hz` : '—'}</dd>
          </div>
          <div>
            <dt>Objectiu</dt>
            <dd>{reading ? `${reading.targetFrequency.toFixed(1)} Hz` : '—'}</dd>
          </div>
        </dl>
      </main>

      <footer className="controls">
        <div className="error-slot">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>

        <LevelMeter level={level} active={listening} />

        <div className="footer-row">
          <div
            className={`mic-status${listening ? ' on' : ''}${
              status === 'starting' ? ' starting' : ''
            }`}
          >
            <span className="mic-dot" aria-hidden="true" />
            <span>{micLabel}</span>
            <button
              className="link"
              onClick={toggleMicrophone}
              disabled={status === 'starting'}
            >
              {listening ? 'Atura' : status === 'error' ? 'Reintenta' : 'Activa'}
            </button>
          </div>
          <button
            className={reading ? 'secondary' : 'secondary secondary-hidden'}
            onClick={() => void playReferenceTone()}
            disabled={!reading}
            aria-hidden={!reading}
            tabIndex={reading ? 0 : -1}
            title={`Escoltar ${noteLabel} de referència`}
          >
            Escoltar
          </button>
        </div>

        <p className="privacy">L’àudio es processa al teu dispositiu. No s’envia enlloc.</p>
      </footer>
    </div>
  );
}
