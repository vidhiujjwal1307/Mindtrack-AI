import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, AlertCircle, Bell } from 'lucide-react';
import type { AnalysisReading } from '../../../store/sessionStore';

interface AlertsPanelProps {
  latestReading: AnalysisReading | null;
}

function AlertsPanel({ latestReading }: AlertsPanelProps): React.ReactElement {
  const alerts = latestReading?.alerts ?? [];
  const risk = latestReading?.overall_risk ?? 0;

  // Generate contextual alerts
  const allAlerts: Array<{ text: string; severity: 'high' | 'medium' | 'low' }> = [
    ...alerts.map((a) => ({ text: a, severity: 'medium' as const })),
  ];

  if (risk > 80) {
    allAlerts.unshift({ text: 'Critical stress level detected — consider immediate intervention', severity: 'high' });
  }
  if (latestReading && latestReading.depression_risk > 70) {
    allAlerts.push({ text: 'Elevated depression risk indicators detected', severity: 'high' });
  }
  if (latestReading && latestReading.anxiety > 60) {
    allAlerts.push({ text: 'Anxiety markers above threshold', severity: 'medium' });
  }
  if (latestReading && latestReading.micro_expression_pct > 15) {
    allAlerts.push({ text: 'Significant micro-expression variance detected', severity: 'low' });
  }

  const displayAlerts = allAlerts.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-5"
    >
      <div className="flex items-center gap-2 mb-3">
        <Bell className="w-4 h-4 text-accent-amber" />
        <h3 className="text-sm font-semibold text-text-primary">Alerts</h3>
        {displayAlerts.length > 0 && (
          <span className="badge-amber text-[10px]">{displayAlerts.length}</span>
        )}
      </div>

      <div className="space-y-2">
        <AnimatePresence mode="popLayout">
          {displayAlerts.length === 0 ? (
            <p className="text-xs text-text-muted py-2">No alerts at this time</p>
          ) : (
            displayAlerts.map((alert, i) => (
              <motion.div
                key={`${alert.text}-${i}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className={`flex items-start gap-2 p-2.5 rounded-lg text-xs ${
                  alert.severity === 'high'
                    ? 'bg-accent-red/10 border border-accent-red/20 text-accent-red'
                    : alert.severity === 'medium'
                      ? 'bg-accent-amber/10 border border-accent-amber/20 text-accent-amber'
                      : 'bg-accent-cyan/10 border border-accent-cyan/20 text-accent-cyan'
                }`}
              >
                {alert.severity === 'high' ? (
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                )}
                <span>{alert.text}</span>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export default AlertsPanel;
