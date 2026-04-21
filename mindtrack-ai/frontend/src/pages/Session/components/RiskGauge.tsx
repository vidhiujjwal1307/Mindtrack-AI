import { motion } from 'framer-motion';
import { AlertTriangle, Shield, ShieldAlert } from 'lucide-react';
import type { AnalysisReading } from '../../../store/sessionStore';

interface RiskGaugeProps {
  latestReading: AnalysisReading | null;
}

function RiskGauge({ latestReading }: RiskGaugeProps): React.ReactElement {
  const risk = latestReading?.overall_risk ?? 0;

  const getLevel = (r: number): { label: string; color: string; icon: React.ReactNode; bgClass: string } => {
    if (r < 40) return { label: 'LOW RISK', color: '#00e5a0', icon: <Shield className="w-5 h-5" />, bgClass: 'from-accent-green/10 to-transparent' };
    if (r < 70) return { label: 'MODERATE', color: '#ffb020', icon: <AlertTriangle className="w-5 h-5" />, bgClass: 'from-accent-amber/10 to-transparent' };
    return { label: 'HIGH RISK', color: '#ff4f7b', icon: <ShieldAlert className="w-5 h-5" />, bgClass: 'from-accent-red/10 to-transparent' };
  };

  const level = getLevel(risk);
  const angle = (risk / 100) * 180 - 90; // -90 to 90 degrees

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`glass-card p-5 bg-gradient-to-b ${level.bgClass}`}
    >
      <h3 className="text-sm font-semibold text-text-primary mb-3">Overall Risk</h3>

      {/* Gauge SVG */}
      <div className="flex justify-center">
        <svg width="160" height="90" viewBox="0 0 160 90">
          {/* Background arc */}
          <path
            d="M 15 80 A 65 65 0 0 1 145 80"
            fill="none"
            stroke="#1e2d45"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Colored arc */}
          <path
            d="M 15 80 A 65 65 0 0 1 145 80"
            fill="none"
            stroke={level.color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${(risk / 100) * 204} 204`}
            style={{ filter: `drop-shadow(0 0 6px ${level.color}40)` }}
          />
          {/* Needle */}
          <g transform={`rotate(${angle}, 80, 80)`}>
            <line x1="80" y1="80" x2="80" y2="25" stroke={level.color} strokeWidth="2" strokeLinecap="round" />
            <circle cx="80" cy="80" r="4" fill={level.color} />
          </g>
          {/* Labels */}
          <text x="15" y="88" fill="#5a6478" fontSize="8" fontFamily="JetBrains Mono">0</text>
          <text x="138" y="88" fill="#5a6478" fontSize="8" fontFamily="JetBrains Mono">100</text>
        </svg>
      </div>

      {/* Value */}
      <div className="text-center mt-2">
        <motion.p
          key={risk}
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          className="text-3xl font-mono font-bold"
          style={{ color: level.color }}
        >
          {risk.toFixed(1)}%
        </motion.p>
        <div className="flex items-center justify-center gap-1.5 mt-1" style={{ color: level.color }}>
          {level.icon}
          <span className="text-xs font-bold tracking-wider">{level.label}</span>
        </div>
      </div>
    </motion.div>
  );
}

export default RiskGauge;
