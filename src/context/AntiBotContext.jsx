import React, { createContext, useContext, useState, useCallback } from 'react';
import { api } from '../api/client';

const AntiBotContext = createContext();

const SESSION_TOKEN_KEY = 'nbb_human_verified_token';

export const AntiBotProvider = ({ children }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [pendingMessage, setPendingMessage] = useState('');
  const [challenge, setChallenge] = useState({ q: '', token: '' });
  const [userAnswer, setUserAnswer] = useState('');
  const [hpField, setHpField] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedUrl, setVerifiedUrl] = useState('');

  const getStoredToken = () => {
    try {
      return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  };

  const isHumanVerified = useCallback(() => {
    return Boolean(getStoredToken());
  }, []);

  // Fetch a server-signed math challenge (answer is never sent to browser)
  const generateChallenge = useCallback(async () => {
    setUserAnswer('');
    setErrorMsg('');
    setVerifiedUrl('');
    try {
      const data = await api.getContactChallenge();
      setChallenge({ q: data.question, token: data.challengeToken });
    } catch {
      setChallenge({ q: 'Security server unavailable', token: '' });
      setErrorMsg('WhatsApp verification server is offline. Please use the Book Trip form or email us directly.');
    }
  }, []);

  const executeWhatsAppRedirect = useCallback((url) => {
    if (!url) return;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = url;
    } else {
      const newWin = window.open(url, '_blank', 'noopener,noreferrer');
      if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
        window.location.href = url;
      }
    }
  }, []);

  // Public trigger to open WhatsApp with server-side human verification gate
  const openVerifiedWhatsApp = useCallback(async (message = '') => {
    const token = getStoredToken();
    if (token) {
      try {
        const res = await api.verifyContactChallenge({ verifiedToken: token, message });
        if (res.url) {
          executeWhatsAppRedirect(res.url);
          return;
        }
      } catch {
        try {
          sessionStorage.removeItem(SESSION_TOKEN_KEY);
        } catch {
          // ignore storage errors
        }
      }
    }

    setPendingMessage(message);
    setIsSuccess(false);
    setHpField('');
    setIsModalOpen(true);
    await generateChallenge();
  }, [executeWhatsAppRedirect, generateChallenge]);

  // Submit challenge answer to server
  const submitVerification = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!challenge.token) {
      setErrorMsg('Verification service unavailable. Please use our Booking form or email.');
      return;
    }

    const parsed = parseInt(userAnswer.trim(), 10);
    if (isNaN(parsed)) {
      setErrorMsg('Please enter a valid numeric answer.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg('');
    try {
      const res = await api.verifyContactChallenge({
        challengeToken: challenge.token,
        answer: parsed,
        message: pendingMessage,
        hpField
      });

      setIsSuccess(true);
      setVerifiedUrl(res.url);

      if (res.verifiedToken) {
        try {
          sessionStorage.setItem(SESSION_TOKEN_KEY, res.verifiedToken);
        } catch {
          // ignore storage errors
        }
      }

      executeWhatsAppRedirect(res.url);

      setTimeout(() => {
        setIsModalOpen(false);
        setIsSuccess(false);
        setPendingMessage('');
        setUserAnswer('');
        setVerifiedUrl('');
      }, 600);
    } catch (err) {
      setErrorMsg(err.message || 'Incorrect answer. Please try this new verification question.');
      await generateChallenge();
    } finally {
      setIsVerifying(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setErrorMsg('');
    setUserAnswer('');
    setHpField('');
    setPendingMessage('');
    setIsSuccess(false);
    setVerifiedUrl('');
  };

  return (
    <AntiBotContext.Provider
      value={{
        isModalOpen,
        openVerifiedWhatsApp,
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
        pendingMessage,
        refreshChallenge: generateChallenge,
        isHumanVerified
      }}
    >
      {children}
    </AntiBotContext.Provider>
  );
};

export const useAntiBot = () => {
  const context = useContext(AntiBotContext);
  if (!context) {
    throw new Error('useAntiBot must be used within an AntiBotProvider');
  }
  return context;
};
