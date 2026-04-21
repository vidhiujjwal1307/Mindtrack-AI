import { useRef, useEffect, RefObject } from 'react';
import { motion } from 'framer-motion';
import { Camera, CameraOff, FlipHorizontal, Cpu, Zap } from 'lucide-react';
import type { AnalysisReading } from '../../../store/sessionStore';

interface CameraFeedProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  isReady: boolean;
  error: string | null;
  isMirrored: boolean;
  toggleMirror: () => void;
  latestReading: AnalysisReading | null;
  modelRank: number;
  isActive: boolean;
}

const modelNames: Record<number, string> = {
  1: 'ViT + Raw Spec CNN + Mamba SSM',
  2: 'ViT + Spec CNN + S4',
  3: 'ViT + MFCC CNN + Mamba SSM',
  4: 'ResNet + CNN + LSTM',
  5: 'VGG + MFCC + GRU',
};

function CameraFeed({
  videoRef,
  isReady,
  error,
  isMirrored,
  toggleMirror,
  latestReading,
  modelRank,
  isActive,
}: CameraFeedProps): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);

  // Canvas HUD overlay
  useEffect(() => {
    if (!isReady || !canvasRef.current || !videoRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let scanLineY = 0;
    const riskColor = latestReading
      ? latestReading.overall_risk < 40 ? '#00e5a0' : latestReading.overall_risk < 70 ? '#ffb020' : '#ff4f7b'
      : '#00e5a0';

    const drawOverlay = (): void => {
      const video = videoRef.current;
      if (!video) return;

      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const w = canvas.width;
      const h = canvas.height;

      // Face bounding box (animated)
      const faceX = w * 0.25;
      const faceY = h * 0.1;
      const faceW = w * 0.5;
      const faceH = h * 0.7;

      ctx.strokeStyle = riskColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([]);

      // Corner brackets
      const cornerLen = 24;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(faceX, faceY + cornerLen);
      ctx.lineTo(faceX, faceY);
      ctx.lineTo(faceX + cornerLen, faceY);
      ctx.stroke();
      // Top-right
      ctx.beginPath();
      ctx.moveTo(faceX + faceW - cornerLen, faceY);
      ctx.lineTo(faceX + faceW, faceY);
      ctx.lineTo(faceX + faceW, faceY + cornerLen);
      ctx.stroke();
      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(faceX, faceY + faceH - cornerLen);
      ctx.lineTo(faceX, faceY + faceH);
      ctx.lineTo(faceX + cornerLen, faceY + faceH);
      ctx.stroke();
      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(faceX + faceW - cornerLen, faceY + faceH);
      ctx.lineTo(faceX + faceW, faceY + faceH);
      ctx.lineTo(faceX + faceW, faceY + faceH - cornerLen);
      ctx.stroke();

      // Dashed border
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `${riskColor}40`;
      ctx.strokeRect(faceX, faceY, faceW, faceH);
      ctx.setLineDash([]);

      // Scanning line
      scanLineY = (scanLineY + 1.5) % faceH;
      const gradient = ctx.createLinearGradient(faceX, faceY + scanLineY - 2, faceX, faceY + scanLineY + 2);
      gradient.addColorStop(0, 'transparent');
      gradient.addColorStop(0.5, `${riskColor}60`);
      gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient;
      ctx.fillRect(faceX, faceY + scanLineY - 2, faceW, 4);

      // Eye dots (approximate positions)
      if (latestReading) {
        ctx.fillStyle = riskColor;
        ctx.beginPath();
        ctx.arc(faceX + faceW * 0.35, faceY + faceH * 0.35, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(faceX + faceW * 0.65, faceY + faceH * 0.35, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Emotion chip above face
      if (latestReading) {
        const topEmotion = getTopEmotion(latestReading.emotions as unknown as Record<string, number>);
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.fillStyle = riskColor;
        const emotionText = `${topEmotion.name.toUpperCase()} ${Math.round(topEmotion.value)}%`;
        const textWidth = ctx.measureText(emotionText).width;
        const chipX = faceX + (faceW - textWidth - 16) / 2;

        ctx.fillStyle = `${riskColor}20`;
        ctx.beginPath();
        ctx.roundRect(chipX, faceY - 26, textWidth + 16, 20, 4);
        ctx.fill();
        ctx.fillStyle = riskColor;
        ctx.fillText(emotionText, chipX + 8, faceY - 11);

        // Stress readout below face
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillStyle = '#8a94a6';
        ctx.fillText(
          `STRESS: ${Math.round(latestReading.stress)}%  ANXIETY: ${Math.round(latestReading.anxiety)}%`,
          faceX + 4,
          faceY + faceH + 16
        );
      }

      animFrameRef.current = requestAnimationFrame(drawOverlay);
    };

    animFrameRef.current = requestAnimationFrame(drawOverlay);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [isReady, latestReading, videoRef]);

  if (error) {
    return (
      <div className="glass-card p-6 flex flex-col items-center justify-center h-80">
        <CameraOff className="w-12 h-12 text-text-muted mb-3" />
        <p className="text-text-secondary text-sm text-center">{error}</p>
        <p className="text-text-muted text-xs mt-2">Analysis will use demo mode</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-card overflow-hidden relative"
    >
      {/* HUD Top Bar */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-2 bg-gradient-to-b from-bg-primary/80 to-transparent">
        <div className="flex items-center gap-2">
          <Cpu className="w-3.5 h-3.5 text-accent-cyan" />
          <span className="text-xs font-mono text-accent-cyan">
            {modelNames[modelRank] || 'Unknown'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-text-muted">30 FPS</span>
          <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-accent-green animate-pulse' : 'bg-text-muted'}`} />
        </div>
      </div>

      {/* Video */}
      <div className="relative aspect-[4/3] bg-bg-secondary">
        <video
          ref={videoRef as React.RefObject<HTMLVideoElement>}
          autoPlay
          muted
          playsInline
          className={`w-full h-full object-cover ${isMirrored ? 'scale-x-[-1]' : ''}`}
        />
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full pointer-events-none ${isMirrored ? 'scale-x-[-1]' : ''}`}
        />

        {/* Mirror Toggle */}
        <button
          onClick={toggleMirror}
          className="absolute bottom-3 right-3 z-10 p-2 rounded-lg bg-bg-primary/60 backdrop-blur-sm text-text-secondary hover:text-text-primary transition-colors"
          title="Toggle mirror"
        >
          <FlipHorizontal className="w-4 h-4" />
        </button>

        {/* Loading state */}
        {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-bg-secondary">
            <div className="text-center">
              <Camera className="w-10 h-10 text-text-muted mb-2 mx-auto animate-pulse" />
              <p className="text-text-muted text-sm">Initializing camera...</p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function getTopEmotion(emotions: Record<string, number>): { name: string; value: number } {
  let topName = 'neutral';
  let topValue = 0;
  for (const [name, value] of Object.entries(emotions)) {
    if (value > topValue) {
      topName = name;
      topValue = value;
    }
  }
  return { name: topName, value: topValue };
}

export default CameraFeed;
