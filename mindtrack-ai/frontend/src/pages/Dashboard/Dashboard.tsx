import { motion } from 'framer-motion';
import { Activity, Users, AlertTriangle, Brain, TrendingUp, Clock } from 'lucide-react';
import StatsGrid from './components/StatsGrid';
import TrendChart from './components/TrendChart';
import ModelComparison from './components/ModelComparison';

function Dashboard(): React.ReactElement {
  return (
    <div className="page-container">
      {/* Header */}
      <div className="mb-8">
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="page-title"
        >
          Dashboard
        </motion.h1>
        <p className="text-text-secondary mt-1">
          Overview of your mental health analysis sessions
        </p>
      </div>

      {/* Stats Grid */}
      <StatsGrid />

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mt-6">
        <TrendChart />
        <ModelComparison />
      </div>

      {/* Recent Sessions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="glass-card p-6 mt-6"
      >
        <h2 className="section-title mb-4">Recent Sessions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-text-secondary">
                <th className="text-left py-3 px-4 font-medium">Date</th>
                <th className="text-left py-3 px-4 font-medium">Duration</th>
                <th className="text-left py-3 px-4 font-medium">Avg Stress</th>
                <th className="text-left py-3 px-4 font-medium">Risk Level</th>
                <th className="text-left py-3 px-4 font-medium">Model</th>
                <th className="text-left py-3 px-4 font-medium">Readings</th>
              </tr>
            </thead>
            <tbody>
              {recentSessions.map((session, i) => (
                <motion.tr
                  key={session.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.05 }}
                  className="border-b border-border/50 hover:bg-bg-hover/50 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono text-xs">{session.date}</td>
                  <td className="py-3 px-4 font-mono text-xs">{session.duration}</td>
                  <td className="py-3 px-4">
                    <span className="font-mono font-semibold" style={{ color: getStressColor(session.avgStress) }}>
                      {session.avgStress}%
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={getRiskBadge(session.risk)}>{session.risk}</span>
                  </td>
                  <td className="py-3 px-4 text-text-secondary text-xs">{session.model}</td>
                  <td className="py-3 px-4 font-mono text-xs text-text-secondary">{session.readings}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

// Demo data
const recentSessions = [
  { id: '1', date: '2026-03-14 14:32', duration: '12:45', avgStress: 42, risk: 'MODERATE', model: 'ViT + CNN + Mamba', readings: 38 },
  { id: '2', date: '2026-03-13 09:15', duration: '08:20', avgStress: 28, risk: 'LOW', model: 'ViT + CNN + Mamba', readings: 25 },
  { id: '3', date: '2026-03-12 16:50', duration: '22:10', avgStress: 71, risk: 'HIGH', model: 'ViT + Raw Spec + Mamba', readings: 66 },
  { id: '4', date: '2026-03-11 11:00', duration: '15:30', avgStress: 55, risk: 'MODERATE', model: 'ViT + MFCC + S4', readings: 46 },
  { id: '5', date: '2026-03-10 08:45', duration: '10:05', avgStress: 19, risk: 'LOW', model: 'ViT + CNN + Mamba', readings: 30 },
];

function getStressColor(stress: number): string {
  if (stress < 40) return '#00e5a0';
  if (stress < 70) return '#ffb020';
  return '#ff4f7b';
}

function getRiskBadge(risk: string): string {
  switch (risk) {
    case 'LOW': return 'badge-green';
    case 'MODERATE': return 'badge-amber';
    case 'HIGH': return 'badge-red';
    default: return 'badge-cyan';
  }
}

export default Dashboard;
