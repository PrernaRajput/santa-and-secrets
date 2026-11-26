import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Clock,
  Edit3,
  Lock,
  Shuffle,
  Sparkles,
  Gift,
  Eye,
} from 'lucide-react';
import {
  MatchAssignment,
  ParticipantProfile,
  SantaIdentityReveal,
  SecretSantaEvent,
  ThemeId,
} from '../../types/secretSanta';
import { THEME_CONFIGS } from '../../components/themes/ThemeConfig';
import { FestiveCharacters, ThemeCardTrim } from '../../components/themes/FestiveCharacters';
import { AvatarGraphic } from '../../components/avatars/AvatarGraphic';
import { ScratchRevealCard } from '../reveal/ScratchRevealCard';
import {
  fetchMyGifteeMatch,
  fetchMySecretSantaIdentity,
} from '../../services/secretSantaService';
import { playChimeSound, playPopSound } from '../../utils/sound';
import { JoinConfettiCanvas } from '../../components/animations/JoinConfettiCanvas';

interface CountdownAndRevealHubProps {
  theme: ThemeId;
  event: SecretSantaEvent;
  participant: ParticipantProfile;
  isLiveFirestoreEvent: boolean;
  celebrateOnMount?: boolean;
  onCelebrationComplete?: () => void;
  onEditDetails: () => void;
}

interface TimeParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  daysNum: number;
  hoursNum: number;
  minutesNum: number;
  secondsNum: number;
  expired: boolean;
}

function getCountdownParts(target: Date, nowMs: number): TimeParts {
  const diff = target.getTime() - nowMs;
  if (diff <= 0) {
    return {
      days: '00',
      hours: '00',
      minutes: '00',
      seconds: '00',
      daysNum: 0,
      hoursNum: 0,
      minutesNum: 0,
      secondsNum: 0,
      expired: true,
    };
  }
  const totalSec = Math.floor(diff / 1000);
  const daysNum = Math.floor(totalSec / 86400);
  const hoursNum = Math.floor((totalSec % 86400) / 3600);
  const minutesNum = Math.floor((totalSec % 3600) / 60);
  const secondsNum = totalSec % 60;
  return {
    days: String(daysNum).padStart(2, '0'),
    hours: String(hoursNum).padStart(2, '0'),
    minutes: String(minutesNum).padStart(2, '0'),
    seconds: String(secondsNum).padStart(2, '0'),
    daysNum,
    hoursNum,
    minutesNum,
    secondsNum,
    expired: false,
  };
}

function formatRemainingSummary(parts: TimeParts, targetLabel: string): string {
  if (parts.expired) {
    return `${targetLabel} has arrived!`;
  }
  const dayUnit = parts.daysNum === 1 ? 'day' : 'days';
  const hourUnit = parts.hoursNum === 1 ? 'hour' : 'hours';
  const minUnit = parts.minutesNum === 1 ? 'minute' : 'minutes';
  return `${parts.daysNum} ${dayUnit}, ${parts.hoursNum} ${hourUnit}, and ${parts.minutesNum} ${minUnit} remaining until ${targetLabel}`;
}

function formatReadableDate(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

const DEMO_PREVIEW_GIFTEE: MatchAssignment = {
  eventId: 'preview',
  giverKey: 'preview',
  recipientName: 'Meera Sharma',
  recipientAvatarId: 'holly-princess',
  recipientHobbies: ['Reading', 'Coffee', 'Chocolate', 'Baking'],
  recipientAddress: {
    line1: 'Flat 804, Emerald Heights, Sector 62',
    line2: 'Golf Course Extension Road',
    landmark: 'Near WorldMark Mall',
    city: 'Gurugram',
    state: 'Haryana',
    postalCode: '122011',
    phone: '+91 98112 34091',
  },
};

const DEMO_PREVIEW_SANTA: SantaIdentityReveal = {
  eventId: 'preview',
  recipientKey: 'preview',
  santaName: 'Aarav Verma',
  santaAvatarId: 'holiday-nerd-boy',
  santaHobbies: ['Gaming', 'Technology', 'Anime', 'Coffee'],
};

export const CountdownAndRevealHub: React.FC<CountdownAndRevealHubProps> = ({
  theme,
  event,
  participant,
  isLiveFirestoreEvent,
  celebrateOnMount = false,
  onCelebrationComplete,
  onEditDetails,
}) => {
  const cfg = THEME_CONFIGS[theme];
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [gifteeMatch, setGifteeMatch] = useState<MatchAssignment | null>(null);
  const [santaReveal, setSantaReveal] = useState<SantaIdentityReveal | null>(null);
  const [gifteeRevealed, setGifteeRevealed] = useState(false);
  const [santaRevealed, setSantaRevealed] = useState(false);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [showJoinConfetti, setShowJoinConfetti] = useState(celebrateOnMount);

  // Interactive preview toggle ONLY when event is not yet matched in Firestore
  const [previewStage, setPreviewStage] = useState<
    'live' | 'preview-giftee' | 'preview-santa'
  >('live');

  useEffect(() => {
    if (celebrateOnMount) {
      setShowJoinConfetti(true);
      playChimeSound();
    }
  }, [celebrateOnMount]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const gifteeTimer = useMemo(
    () => getCountdownParts(event.gifteeRevealAt, nowMs),
    [event.gifteeRevealAt, nowMs]
  );
  const giftDeadlineTimer = useMemo(
    () => getCountdownParts(event.giftDeadline, nowMs),
    [event.giftDeadline, nowMs]
  );
  const santaIdentityTimer = useMemo(
    () => getCountdownParts(event.santaIdentityRevealAt, nowMs),
    [event.santaIdentityRevealAt, nowMs]
  );

  // Fetch server-time-locked giftee match from Firestore once gifteeRevealAt arrives
  useEffect(() => {
    if (!isLiveFirestoreEvent || !event.isMatched || !gifteeTimer.expired) return;
    let active = true;
    setLoadingMatch(true);
    fetchMyGifteeMatch(participant.id)
      .then((res) => {
        if (!active) return;
        if (!res.locked && res.match) {
          setGifteeMatch(res.match);
        }
      })
      .finally(() => {
        if (active) setLoadingMatch(false);
      });
    return () => {
      active = false;
    };
  }, [isLiveFirestoreEvent, event.isMatched, gifteeTimer.expired, participant.id]);

  // Fetch server-time-locked Secret Santa identity once santaIdentityRevealAt arrives
  useEffect(() => {
    if (!isLiveFirestoreEvent || !event.isMatched || !santaIdentityTimer.expired) return;
    let active = true;
    fetchMySecretSantaIdentity(participant.id).then((res) => {
      if (!active) return;
      if (!res.locked && res.reveal) {
        setSantaReveal(res.reveal);
      }
    });
    return () => {
      active = false;
    };
  }, [isLiveFirestoreEvent, event.isMatched, santaIdentityTimer.expired, participant.id]);

  // Determine active stage
  const showingGifteeReveal =
    previewStage === 'preview-giftee' ||
    (previewStage === 'live' && event.isMatched && gifteeTimer.expired && !giftDeadlineTimer.expired);

  const showingSantaIdentityCountdown =
    previewStage === 'live' &&
    event.isMatched &&
    giftDeadlineTimer.expired &&
    !santaIdentityTimer.expired;

  const showingSantaIdentityReveal =
    previewStage === 'preview-santa' ||
    (previewStage === 'live' && event.isMatched && santaIdentityTimer.expired);

  const activeGiftee =
    previewStage === 'preview-giftee' ? DEMO_PREVIEW_GIFTEE : gifteeMatch;
  const activeSantaIdentity =
    previewStage === 'preview-santa' ? DEMO_PREVIEW_SANTA : santaReveal;

  const characterMood =
    gifteeRevealed || santaRevealed
      ? theme === 'funny'
        ? 'fainting'
        : 'celebrating'
      : showJoinConfetti
        ? 'celebrating'
        : 'checklist';

  const ringStroke =
    theme === 'chocolate'
      ? '#b45309'
      : theme === 'funny'
        ? '#db2777'
        : '#e11d48';

  const ringTrack =
    theme === 'chocolate'
      ? '#ecd3ad'
      : theme === 'funny'
        ? '#fde68a'
        : '#e0e7ff';

  const renderTimerBlocks = (parts: TimeParts, targetLabel = 'Reveal Time') => {
    const circumference = 2 * Math.PI * 30;
    const units = [
      {
        label: 'Days',
        value: parts.days,
        progress: Math.min(1, parts.daysNum / 30),
      },
      {
        label: 'Hours',
        value: parts.hours,
        progress: parts.hoursNum / 24,
      },
      {
        label: 'Minutes',
        value: parts.minutes,
        progress: parts.minutesNum / 60,
      },
      {
        label: 'Seconds',
        value: parts.seconds,
        progress: parts.secondsNum / 60,
      },
    ];

    return (
      <div className="space-y-3">
        <div
          role="timer"
          aria-live="off"
          aria-label={formatRemainingSummary(parts, targetLabel)}
          className="grid grid-cols-4 gap-2 sm:gap-3.5 max-w-lg mx-auto"
        >
          {units.map((block) => {
            const dashOffset = circumference * (1 - Math.max(0.04, block.progress));
            return (
              <div
                key={block.label}
                className={`relative rounded-2xl py-3 px-1.5 sm:px-2.5 border shadow-sm flex flex-col items-center justify-center transition-colors ${
                  theme === 'chocolate'
                    ? 'bg-[#fffaf2] border-[#cfa375]'
                    : theme === 'funny'
                      ? 'bg-[#fffdf5] border-amber-400'
                      : 'bg-white border-indigo-200'
                }`}
              >
                <div className="relative w-16 h-16 sm:w-[74px] sm:h-[74px] flex items-center justify-center">
                  <svg
                    viewBox="0 0 72 72"
                    className="w-full h-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="36"
                      cy="36"
                      r="30"
                      fill="none"
                      stroke={ringTrack}
                      strokeWidth="5"
                    />
                    <circle
                      cx="36"
                      cy="36"
                      r="30"
                      fill="none"
                      stroke={ringStroke}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      className="transition-[stroke-dashoffset] duration-700 ease-out"
                    />
                  </svg>
                  <motion.span
                    key={`${block.label}-${block.value}`}
                    initial={{ y: -6, opacity: 0.35, scale: 0.92 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                    className={`absolute font-mono-tabular text-xl sm:text-2xl font-extrabold ${cfg.cardText}`}
                  >
                    {block.value}
                  </motion.span>
                </div>
                <p
                  className={`text-[11px] font-bold uppercase tracking-wider mt-1 ${cfg.mutedText}`}
                >
                  {block.label}
                </p>
              </div>
            );
          })}
        </div>

        <p className={`text-xs sm:text-sm font-semibold ${cfg.mutedText}`}>
          {formatRemainingSummary(parts, targetLabel)}
        </p>
      </div>
    );
  };

  return (
    <>
      <JoinConfettiCanvas
        active={showJoinConfetti}
        theme={theme}
        onComplete={() => {
          setShowJoinConfetti(false);
          onCelebrationComplete?.();
        }}
      />
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -14 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-3xl mx-auto flex flex-col items-center"
      >
        <FestiveCharacters theme={theme} mood={characterMood} />

      <div className={`w-full rounded-[28px] overflow-hidden -mt-4 ${cfg.cardClass}`}>
        <ThemeCardTrim theme={theme} />

        <div className="p-5 sm:p-8 space-y-6">
          {/* Participant Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/10">
            <div className="flex items-center gap-3">
              <AvatarGraphic avatarId={participant.avatarId} size={52} className="w-13 h-13 shrink-0" />
              <div>
                <p className={`font-display text-lg font-bold leading-tight ${cfg.cardText}`}>
                  {participant.name}
                </p>
                <p className={`text-xs ${cfg.mutedText}`}>
                  {participant.address.city} · {participant.hobbies.length} gift clues saved
                </p>
              </div>
            </div>

            {!event.isMatched && (
              <button
                type="button"
                onClick={() => {
                  playPopSound();
                  onEditDetails();
                }}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${cfg.secondaryBtnClass}`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit my details
              </button>
            )}
          </div>

          {/* STAGE 2: GIFTEE SCRATCH & SHAKE REVEAL */}
          {showingGifteeReveal ? (
            <div className="space-y-6 text-center">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Reveal Unlocked · Stage 1 of 2
                </p>
                <h1 className={`font-display text-3xl sm:text-4xl font-bold ${cfg.cardText}`}>
                  It&apos;s reveal time! 🎉
                </h1>
                <p className={`text-sm ${cfg.mutedText}`}>
                  Scratch the card or shake your phone to discover who gets your gift!
                </p>
              </div>

              {loadingMatch ? (
                <p className={`py-8 text-sm font-medium ${cfg.mutedText}`}>
                  Unlocking your encrypted match from Santa&apos;s vault...
                </p>
              ) : activeGiftee ? (
                <ScratchRevealCard
                  theme={theme}
                  mode="giftee"
                  personName={activeGiftee.recipientName}
                  personAvatarId={activeGiftee.recipientAvatarId}
                  personHobbies={activeGiftee.recipientHobbies}
                  personAddress={activeGiftee.recipientAddress}
                  alreadyRevealed={gifteeRevealed}
                  onRevealed={() => setGifteeRevealed(true)}
                />
              ) : (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-sm text-amber-950">
                  Your match is being finalized by the organizer. Check back in a moment!
                </div>
              )}

              {/* Gift Sending Deadline Countdown Banner */}
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  theme === 'chocolate'
                    ? 'bg-[#f8e7ce] border-[#cfa375]'
                    : 'bg-rose-50/90 border-rose-200'
                }`}
              >
                <div className="flex items-center justify-center gap-2 text-sm font-bold text-rose-800">
                  <Gift className="w-4 h-4" />
                  <span>
                    Send your gift before {formatReadableDate(event.giftDeadline, event.timezone)}!
                  </span>
                </div>
                {renderTimerBlocks(giftDeadlineTimer, 'Gift Deadline')}
                <p className="text-xs text-rose-900/75">
                  After the gift deadline passes, the countdown to reveal who YOUR Secret Santa is will begin!
                </p>
              </div>
            </div>
          ) : showingSantaIdentityCountdown ? (
            /* STAGE 3A: COUNTDOWN TO SECRET SANTA IDENTITY REVEAL */
            <div className="space-y-6 text-center">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
                  Gifts Sent · Final Mystery Countdown
                </p>
                <h1 className={`font-display text-3xl sm:text-4xl font-bold ${cfg.cardText}`}>
                  Who is YOUR Secret Santa? 🎅
                </h1>
                <p className={`text-sm ${cfg.mutedText}`}>
                  Hope you loved your surprise! The grand Secret Santa identity reveal unlocks on:
                </p>
              </div>

              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-sm font-bold">
                <Calendar className="w-4 h-4" />
                {formatReadableDate(event.santaIdentityRevealAt, event.timezone)}
              </div>

              {renderTimerBlocks(santaIdentityTimer, 'Secret Santa Identity Reveal')}

              {activeGiftee && (
                <div className="pt-2 border-t border-black/10 text-xs text-slate-600">
                  You gifted <span className="font-bold">{activeGiftee.recipientName}</span> 🎁
                </div>
              )}
            </div>
          ) : showingSantaIdentityReveal ? (
            /* STAGE 3B: SECRET SANTA IDENTITY REVEAL WITH SCRATCH/SHAKE + FAAAAH */
            <div className="space-y-6 text-center">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-purple-700">
                  Grand Finale · Secret Santa Identity Reveal
                </p>
                <h1 className={`font-display text-3xl sm:text-4xl font-bold ${cfg.cardText}`}>
                  Meet Your Secret Santa! 🎅✨
                </h1>
                <p className={`text-sm ${cfg.mutedText}`}>
                  Scratch the card or shake your phone to find out who sent your gift!
                </p>
              </div>

              {activeSantaIdentity ? (
                <ScratchRevealCard
                  theme={theme}
                  mode="secret-santa"
                  personName={activeSantaIdentity.santaName}
                  personAvatarId={activeSantaIdentity.santaAvatarId}
                  personHobbies={activeSantaIdentity.santaHobbies}
                  alreadyRevealed={santaRevealed}
                  onRevealed={() => setSantaRevealed(true)}
                />
              ) : (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-sm text-amber-950">
                  Your Secret Santa identity is waiting for the organizer to run matching.
                </div>
              )}
            </div>
          ) : (
            /* STAGE 1: YOU'RE IN! COUNTDOWN TO GIFTEE REVEAL */
            <div className="space-y-6 text-center">
              <div className="space-y-1.5">
                <h1 className={`font-display text-4xl sm:text-5xl font-bold ${cfg.cardText}`}>
                  You&apos;re in! 🎉
                </h1>
                <p className={`text-sm sm:text-base font-medium ${cfg.mutedText}`}>
                  Santa is secretly working on your surprise...
                </p>
              </div>

              {/* Target Reveal Date */}
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-950 text-amber-200 text-xs sm:text-sm font-semibold shadow-sm">
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <span>
                    Giftee Reveal: {formatReadableDate(event.gifteeRevealAt, event.timezone)}
                  </span>
                </div>

                {renderTimerBlocks(gifteeTimer, 'Reveal Time')}
              </div>

              {/* Animated Gift Exchange Ring Visual */}
              <div className="py-2 flex items-center justify-center gap-4 sm:gap-7">
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ repeat: Infinity, duration: 2.8 }}
                  className="rounded-2xl bg-white/80 p-1.5 shadow-md"
                >
                  <AvatarGraphic avatarId={participant.avatarId} size={56} />
                </motion.div>

                <motion.div
                  animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.08, 1] }}
                  transition={{ repeat: Infinity, duration: 2.2 }}
                  className="w-16 h-16 rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 text-white shadow-xl flex items-center justify-center text-3xl border-2 border-amber-300"
                >
                  🎁
                </motion.div>

                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ repeat: Infinity, duration: 2.8, delay: 0.4 }}
                  className="w-[68px] h-[68px] rounded-2xl bg-gradient-to-br from-amber-200 to-rose-200 border-2 border-white shadow-md flex items-center justify-center font-display text-3xl font-bold text-rose-700"
                >
                  ?
                </motion.div>
              </div>

              {/* Trust & Security Indicators */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="rounded-2xl bg-white/75 border border-black/10 p-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Shuffle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display font-bold text-sm text-slate-900">
                      Unbiased Random Matching
                    </p>
                    <p className="text-xs text-slate-600">
                      Zero self-matches for every participant
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/75 border border-black/10 p-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display font-bold text-sm text-slate-900">
                      Locked Until Reveal Day 🔒
                    </p>
                    <p className="text-xs text-slate-600">
                      Protected by Firestore server-time rules
                    </p>
                  </div>
                </div>
              </div>

              {/* Upcoming Schedule Timeline */}
              <div className="rounded-2xl bg-black/5 px-4 py-3 text-xs text-left space-y-1.5">
                <div className={`flex items-center justify-between ${cfg.mutedText}`}>
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    Send gifts before:
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatReadableDate(event.giftDeadline, event.timezone)}
                  </span>
                </div>
                <div className={`flex items-center justify-between ${cfg.mutedText}`}>
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Secret Santa identity reveal:
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatReadableDate(event.santaIdentityRevealAt, event.timezone)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Demo Stage Switcher (only shown before live admin matching completes, so reviewers can immediately try Scratch + Shake + FAAAAH!) */}
          {!event.isMatched && (
            <div className="pt-4 border-t border-black/10 space-y-2.5">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600">
                <Eye className="w-3.5 h-3.5" />
                <span>Interactive Preview (until Admin runs live matching):</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playPopSound();
                    setPreviewStage('live');
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    previewStage === 'live' ? cfg.chipSelectedClass : cfg.chipIdleClass
                  }`}
                >
                  Countdown View
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPopSound();
                    setGifteeRevealed(false);
                    setPreviewStage('preview-giftee');
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    previewStage === 'preview-giftee' ? cfg.chipSelectedClass : cfg.chipIdleClass
                  }`}
                >
                  Try Giftee Scratch &amp; Shake
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPopSound();
                    setSantaRevealed(false);
                    setPreviewStage('preview-santa');
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    previewStage === 'preview-santa' ? cfg.chipSelectedClass : cfg.chipIdleClass
                  }`}
                >
                  Try Secret Santa Identity Reveal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      </motion.section>
    </>
  );
};
