import { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Music } from 'lucide-react';
import type { AnalysisReading } from '../../../store/sessionStore';

interface WaveformVisualProps {
  getTimeDomainData: () => Uint8Array | null;
  getFrequencyData: () => Uint8Array | null;
  isReady: boolean;
  error: string | null;
  latestReading: AnalysisReading | null;
}

function WaveformVisual({
  getTimeDomainData,
  getFrequencyData,
  isReady,
  error,
  latestReading,
}: WaveformVisualProps): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = (): void => {
      canvas.width = canvas.offsetWidth * (window.devicePixelRatio || 1);
      canvas.height = canvas.offsetHeight * (window.devicePixelRatio || 1);
      ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);

      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;

      // Clear
      ctx.fillStyle = '#0a1628';
      ctx.fillRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = '#1e2d4520';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const stressLevel = latestReading?.stress ?? 0;
      const waveColor = stressLevel < 40 ? '#00e5a0' : stressLevel < 70 ? '#ffb020' : '#ff4f7b';

      if (isReady) {
        const timeData = getTimeDomainData();
        if (timeData) {
          // Draw waveform
          ctx.strokeStyle = waveColor;
          ctx.lineWidth = 2;
          ctx.beginPath();

          const sliceWidth = w / timeData.length;
          let x = 0;

          for (let i = 0; i < timeData.length; i++) {
            const v = timeData[i] / 128.0;
            const y = (v * h) / 2;

            if (i === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
            x += sliceWidth;
          }

          ctx.stroke();

          // Glow effect
          ctx.strokeStyle = `${waveColor}30`;
          ctx.lineWidth = 6;
          ctx.beginPath();
          x = 0;
          for (let i = 0; i < timeData.length; i++) {
            const v = timeData[i] / 128.0;
            const y = (v * h) / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            x += sliceWidth;
          }
          ctx.stroke();
        }
      } else {
        // Fallback: animated sine wave
        const time = Date.now() * 0.002;
        ctx.strokeStyle = `${waveColor}60`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x < w; x++) {
          const y = h / 2 + Math.sin(x * 0.02 + time) * 20 + Math.sin(x * 0.05 + time * 1.5) * 10;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [isReady, getTimeDomainData, getFrequencyData, latestReading]);

  const stressLevel = latestReading?.stress ?? 0;
  const voiceFreq = latestReading?.voice_freq ?? 0;
  const voiceAmplitude = latestReading?.voice_amplitude ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          {isReady ? (
            <Mic className="w-4 h-4 text-accent-green" />
          ) : error ? (
            <MicOff className="w-4 h-4 text-accent-red" />
          ) : (
            <Music className="w-4 h-4 text-text-muted animate-pulse" />
          )}
          <span className="text-sm font-medium text-text-primary">Voice Waveform</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="text-text-muted">
            Pitch: <span className="text-accent-cyan">{voiceFreq.toFixed(0)} Hz</span>
          </span>
          <span className="text-text-muted">
            Energy: <span className="text-accent-amber">{voiceAmplitude.toFixed(1)} dB</span>
          </span>
        </div>
      </div>

      {/* Canvas */}
      <canvas ref={canvasRef} className="w-full h-24" />

      {/* Voice Emotion Chip */}
      {latestReading && (
        <div className="px-4 py-2 border-t border-border flex items-center gap-3">
          <span className="text-xs text-text-muted">Voice Emotion:</span>
          <span className="badge-cyan text-xs">
            {getVoiceEmotion(stressLevel)}
          </span>
          <span className="text-xs text-text-muted ml-auto">
            Variance: <span className="font-mono text-accent-violet">
              {latestReading.micro_expression_pct.toFixed(1)}%
            </span>
          </span>
        </div>
      )}
    </motion.div>
  );
}

function getVoiceEmotion(stress: number): string {
  if (stress < 20) return 'Calm';
  if (stress < 40) return 'Neutral';
  if (stress < 60) return 'Tense';
  if (stress < 80) return 'Stressed';
  return 'Distressed';
}

export default WaveformVisual;
