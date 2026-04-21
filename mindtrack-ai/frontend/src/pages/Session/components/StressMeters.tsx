import { motion } from 'framer-motion';
import type { AnalysisReading } from '../../../store/sessionStore';

interface StressMetersProps {
  latestReading: AnalysisReading | null;
}

interface MeterConfig {
  label: string;
  key: keyof Pick<AnalysisReading, 'stress' | 'anxiety' | 'stability' | 'depression_risk' | 'confidence'>;
  color: string;
  bgColor: string;
  invertColor?: boolean;
}

const meters: MeterConfig[] = [
  { label: 'Stress', key: 'stress', color: '#ff4f7b', bgColor: '#ff4f7b15' },
  { label: 'Anxiety', key: 'anxiety', color: '#ff7a45', bgColor: '#ff7a4515' },
  { label: 'Stability', key: 'stability', color: '#00e5a0', bgColor: '#00e5a015', invertColor: true },
  { label: 'Depression Risk', key: 'depression_risk', color: '#9d6fff', bgColor: '#9d6fff15' },
  { label: 'Confidence', key: 'confidence', color: '#00d4ff', bgColor: '#00d4ff15', invertColor: true },
];

function StressMeters({ latestReading }: StressMetersProps): React.ReactElement {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-5"
    >
      <h3 className="text-sm font-semibold text-text-primary mb-4">Analysis Metrics</h3>
      <div className="space-y-4">
        {meters.map((meter) => {
          const value = latestReading ? latestReading[meter.key] : 0;
          const displayValue = typeof value === 'number' ? value : 0;

          return (
            <div key={meter.label}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-text-secondary">{meter.label}</span>
                <span
                  className="text-sm font-mono font-bold"
                  style={{ color: meter.color }}
                >
                  {displayValue.toFixed(1)}%
                </span>
              </div>
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: meter.bgColor }}
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: meter.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(displayValue, 100)}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

export default StressMeters;
