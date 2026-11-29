import React, { useEffect, useRef } from 'react';
import { useAntiBot } from '../context/AntiBotContext';

const AntiBotVerificationModal = () => {
  const {
    isModalOpen,
    closeModal,
    challenge,
    userAnswer,
    setUserAnswer,
    hpField,
    setHpField,
    submitVerification,
    errorMsg,
    isSuccess,
    isVerifying,
    verifiedUrl,
    refreshChallenge
  } = useAntiBot();

  const inputRef = useRef(null);

  useEffect(() => {
    if (isModalOpen) {
      const timer = setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 100);

      const handleKeyDown = (e) => {
        if (e.key === 'Escape') closeModal();
      };
      window.addEventListener('keydown', handleKeyDown);

      return () => {
        clearTimeout(timer);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isModalOpen, closeModal]);

  if (!isModalOpen) return null;

  return (
    <div className="antibot-modal-overlay" onClick={closeModal} role="dialog" aria-modal="true">
      <div
        className="antibot-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="antibot-close-btn"
          onClick={closeModal}
          aria-label="Close Verification"
        >
          <i className="fas fa-times"></i>
        </button>

        <div className="antibot-header">
          <div className="antibot-shield-icon">
            <i className="fas fa-shield-halved"></i>
          </div>
          <h3>Traveler Security Check</h3>
          <p className="antibot-subtitle">
            To protect our local travel team from automated spam & scraping bots, please verify you are a genuine human traveler before connecting to WhatsApp.
          </p>
        </div>

        <form onSubmit={submitVerification} className="antibot-form">
          {/* Honeypot field hidden from human users */}
          <input
            type="text"
            name="website"
            value={hpField}
            onChange={(e) => setHpField(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0 }}
          />

          <div className="antibot-challenge-box">
            <span className="antibot-label">Security Challenge:</span>
            <div className="antibot-expression-row">
              <span className="antibot-math-text">
                {challenge.token ? (
                  <>What is <strong>{challenge.q}</strong> = ?</>
                ) : (
                  <strong>{challenge.q || 'Loading challenge...'}</strong>
                )}
              </span>
              <button
                type="button"
                className="antibot-refresh-btn"
                onClick={refreshChallenge}
                title="Get another question"
              >
                <i className="fas fa-arrows-rotate"></i>
              </button>
            </div>
          </div>

          <div className="antibot-input-wrap">
            <input
              ref={inputRef}
              type="number"
              className="antibot-number-input"
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="Enter your answer"
              required
              disabled={isSuccess || isVerifying || !challenge.token}
            />
          </div>

          {errorMsg && (
            <div className="antibot-error-msg">
              <i className="fas fa-circle-exclamation"></i> {errorMsg}
            </div>
          )}

          {isSuccess && verifiedUrl && (
            <div className="antibot-success-msg">
              <i className="fas fa-circle-check"></i> Verification successful! Opening WhatsApp...
              <div style={{ marginTop: '0.8rem' }}>
                <a
                  href={verifiedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#25d366', fontWeight: '700', textDecoration: 'underline', fontSize: '1.3rem' }}
                >
                  Click here if WhatsApp didn't open automatically &rarr;
                </a>
              </div>
            </div>
          )}

          <button
            type="submit"
            className={`btn btn-primary antibot-submit-btn ${isSuccess ? 'btn-success' : ''}`}
            disabled={isSuccess || isVerifying || !challenge.token}
          >
            {isSuccess || isVerifying ? (
              <>
                <i className="fas fa-spinner fa-spin"></i> {isVerifying ? 'Verifying...' : 'Connecting...'}
              </>
            ) : (
              <>
                <i className="fab fa-whatsapp"></i> Verify & Open WhatsApp
              </>
            )}
          </button>
        </form>

        <div className="antibot-footer-notice">
          <i className="fas fa-lock"></i> Server-verified session check. Phone numbers are never exposed in page source.
        </div>
      </div>
    </div>
  );
};

export default AntiBotVerificationModal;
