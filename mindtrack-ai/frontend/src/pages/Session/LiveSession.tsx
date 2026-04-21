import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { Play, Square, Pause, Clock, Wifi, WifiOff, Settings2, ChevronDown } from 'lucide-react';
import CameraFeed from './components/CameraFeed';
import WaveformVisual from './components/WaveformVisual';
import StressMeters from './components/StressMeters';
import RiskGauge from './components/RiskGauge';
import AIChat from './components/AIChat';
import AlertsPanel from './components/AlertsPanel';
import { useCamera } from '../../hooks/useCamera';
import { useMicrophone } from '../../hooks/useMicrophone';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useSession } from '../../hooks/useSession';
import useSessionStore from '../../store/sessionStore';

function LiveSession(): React.ReactElement {
  const { startSession, stopSession, isActive, formattedDuration } = useSession();
  const { videoRef, stream, isReady: cameraReady, error: cameraError, isMirrored, toggleMirror, captureFrame } = useCamera();
  const { isReady: micReady, error: micError, getTimeDomainData, getFrequencyData } = useMicrophone(stream);
  
  const sessionId = useSessionStore((s) => s.sessionId);
  const latestReading = useSessionStore((s) => s.latestReading);
  const readings = useSessionStore((s) => s.readings);
  const modelRank = useSessionStore((s) => s.modelRank);
  const setModelRank = useSessionStore((s) => s.setModelRank);

  const { isConnected, send } = useWebSocket({ sessionId: isActive ? sessionId : null });

  const [showModelSelect, setShowModelSelect] = useState(false);
  const frameIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Send frames every 2 seconds when active
  useEffect(() => {
    if (isActive && isConnected && cameraReady) {
      frameIntervalRef.current = setInterval(() => {
        const frame = captureFrame();
        if (frame) {
          send({ type: 'frame', data: { video: frame, timestamp: Date.now() } });
        }
      }, 2000);
    }

    return () => {
      if (frameIntervalRef.current) {
        clearInterval(frameIntervalRef.current);
      }
    };
  }, [isActive, isConnected, cameraReady, captureFrame, send]);

  const handleStart = async (): Promise<void> => {
    await startSession();
  };

  const handleStop = async (): Promise<void> => {
    await stopSession();
  };

  const modelOptions = [
    { rank: 1, name: 'ViT + Raw Spec CNN + Mamba SSM', badge: 'Gold Standard', f1: '79.5%' },
    { rank: 2, name: 'ViT + Raw Spec CNN + S4 SSM', badge: 'High Precision', f1: '79.1%' },
    { rank: 3, name: 'ConvNeXt + Raw Spec CNN + Mamba SSM', badge: 'Efficient', f1: '78.9%' },
  ];

  return (
    <div className="page-container pb-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title">Live Session</h1>
          <p className="text-text-secondary text-sm mt-1">
            Real-time multi-modal stress analysis
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Model Selector */}
          <div className="relative">
            <button
              onClick={() => setShowModelSelect(!showModelSelect)}
              className="btn-secondary text-sm py-2 px-4"
            >
              <Settings2 className="w-4 h-4" />
              Rank {modelRank}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showModelSelect && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute right-0 top-full mt-2 w-72 glass-card p-2 z-50 shadow-xl"
              >
                {modelOptions.map((m) => (
                  <button
                    key={m.rank}
                    onClick={() => { setModelRank(m.rank); setShowModelSelect(false); }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${
                      modelRank === m.rank
                        ? 'bg-accent-green/10 text-accent-green'
                        : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Rank #{m.rank} — {m.badge}</span>
                      <span className="font-mono text-xs text-accent-cyan">F1: {m.f1}</span>
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">{m.name}</p>
                  </button>
                ))}
              </motion.div>
            )}
          </div>

          {/* Status */}
          <div className="flex items-center gap-2 text-sm">
            {isConnected ? (
              <Wifi className="w-4 h-4 text-accent-green" />
            ) : (
              <WifiOff className="w-4 h-4 text-accent-red" />
            )}
            <span className="font-mono text-text-secondary">{formattedDuration}</span>
          </div>

          {/* Session Controls */}
          {!isActive ? (
            <button onClick={handleStart} className="btn-primary py-2 px-5">
              <Play className="w-4 h-4" /> Start
            </button>
          ) : (
            <button onClick={handleStop} className="btn-danger py-2 px-5">
              <Square className="w-4 h-4" /> Stop
            </button>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left Column: Camera + Waveform */}
        <div className="xl:col-span-5 space-y-4">
          <CameraFeed
            videoRef={videoRef}
            isReady={cameraReady}
            error={cameraError}
            isMirrored={isMirrored}
            toggleMirror={toggleMirror}
            latestReading={latestReading}
            modelRank={modelRank}
            isActive={isActive}
          />
          <WaveformVisual
            getTimeDomainData={getTimeDomainData}
            getFrequencyData={getFrequencyData}
            isReady={micReady}
            error={micError}
            latestReading={latestReading}
          />
        </div>

        {/* Center Column: Meters + Gauge */}
        <div className="xl:col-span-3 space-y-4">
          <StressMeters latestReading={latestReading} />
          <RiskGauge latestReading={latestReading} />
          <AlertsPanel latestReading={latestReading} />
        </div>

        {/* Right Column: AI Chat */}
        <div className="xl:col-span-4">
          <AIChat latestReading={latestReading} isActive={isActive} />
        </div>
      </div>
    </div>
  );
}

export default LiveSession;
