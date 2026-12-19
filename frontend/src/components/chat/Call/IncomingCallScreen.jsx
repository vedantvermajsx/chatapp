import { Phone, PhoneOff, Video } from 'lucide-react';
import { useCall } from '../../../contexts/CallContext';
import { useTheme } from '../../../contexts/ThemeContext';

const IncomingCallScreen = () => {
  const { incomingCall, acceptCall, rejectCall } = useCall();
  const { theme } = useTheme();

  const temp = 'https://res.cloudinary.com/dfxi4ihfs/image/upload/w_200,h_200,c_fill/v1782369805/male_g68rxt.avif';

  if (!incomingCall) return null;

  const caller = incomingCall.callerData;
  const isLight = !!theme?.isLight;

  const primaryText = isLight ? '#171717' : '#ededed';
  const secondaryText = isLight ? '#52525b' : '#a1a1a6';
  const cardBg = isLight ? '#ffffff' : '#19191b';
  const borderColor = isLight ? 'rgba(23,23,23,0.08)' : 'rgba(237,237,237,0.08)';

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/90">
      <div
        className="relative w-full sm:max-w-sm mx-auto rounded-t-3xl sm:rounded-3xl shadow-lg overflow-hidden border"
        style={{ background: cardBg, borderColor }}
      >

        <div className="relative px-8 pt-10 pb-10 text-center" style={{ paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))' }}>
          <div className="relative mx-auto w-28 h-28 mb-6">
            <div
              className="absolute -inset-1.5 rounded-full animate-spin-slow"
              style={{ background: 'conic-gradient(from 0deg, #6366f1, #a855f7, #ec4899, #6366f1)' }}
            />
            <div className="absolute inset-0 rounded-full" style={{ backgroundColor: theme?.background }} />
            <div className="absolute inset-[3px] rounded-full overflow-hidden shadow-xl bg-gray-200">
              <img
                src={caller?.avatar || temp}
                alt="Caller"
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="absolute inset-0 rounded-full border-2 border-white/20" />
          </div>

          <h2 className="text-2xl font-medium mb-1.5 tracking-tight" style={{ color: primaryText }}>
            {caller?.username}
          </h2>
          <div className="flex items-center justify-center gap-1.5 mb-9">
            <p className="text-sm font-medium" style={{ color: secondaryText }}>
              Incoming {incomingCall.isVideo ? 'video' : 'voice'} call
            </p>
          </div>

          <div className="flex justify-center gap-10">
            <div className="flex flex-col items-center gap-2.5">
              <button
                onClick={rejectCall}
                aria-label="Decline call"
                className="w-[4.5rem] h-[4.5rem] rounded-full bg-[#dc2626] hover:bg-[#c42222] active:scale-[0.98] flex items-center justify-center text-white transition-[color,background-color,border-color,opacity,transform] duration-150"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
              <span className="text-xs font-medium" style={{ color: secondaryText }}>Decline</span>
            </div>

            <div className="flex flex-col items-center gap-2.5">
              <button
                onClick={acceptCall}
                aria-label="Accept call"
                className="w-[4.5rem] h-[4.5rem] rounded-full bg-[#15803d] hover:bg-[#136f35] active:scale-[0.98] flex items-center justify-center text-white transition-[color,background-color,border-color,opacity,transform] duration-150"
              >
                {incomingCall.isVideo ? <Video className="w-6 h-6" /> : <Phone className="w-6 h-6" />}
              </button>
              <span className="text-xs font-medium" style={{ color: secondaryText }}>Accept</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IncomingCallScreen;