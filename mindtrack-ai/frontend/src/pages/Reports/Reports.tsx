import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, Calendar, Clock, TrendingUp, ChevronRight, Search } from 'lucide-react';
import api from '../../api/client';

interface SessionReport {
  id: string;
  date: string;
  duration: string;
  avgStress: number;
  peakStress: number;
  risk: string;
  modelUsed: string;
  totalReadings: number;
  hasConsult: boolean;
}

// Demo data
const demoReports: SessionReport[] = [
  { id: '1', date: '2026-03-14 14:32', duration: '12:45', avgStress: 42, peakStress: 78, risk: 'MODERATE', modelUsed: 'ViT + CNN + Mamba', totalReadings: 38, hasConsult: true },
  { id: '2', date: '2026-03-13 09:15', duration: '08:20', avgStress: 28, peakStress: 45, risk: 'LOW', modelUsed: 'ViT + CNN + Mamba', totalReadings: 25, hasConsult: false },
  { id: '3', date: '2026-03-12 16:50', duration: '22:10', avgStress: 71, peakStress: 92, risk: 'HIGH', modelUsed: 'ViT + Raw Spec + Mamba', totalReadings: 66, hasConsult: true },
  { id: '4', date: '2026-03-11 11:00', duration: '15:30', avgStress: 55, peakStress: 68, risk: 'MODERATE', modelUsed: 'ViT + MFCC + S4', totalReadings: 46, hasConsult: false },
  { id: '5', date: '2026-03-10 08:45', duration: '10:05', avgStress: 19, peakStress: 31, risk: 'LOW', modelUsed: 'ViT + CNN + Mamba', totalReadings: 30, hasConsult: false },
  { id: '6', date: '2026-03-09 13:20', duration: '18:40', avgStress: 63, peakStress: 85, risk: 'MODERATE', modelUsed: 'ViT + CNN + Mamba', totalReadings: 56, hasConsult: true },
  { id: '7', date: '2026-03-08 10:30', duration: '07:15', avgStress: 22, peakStress: 38, risk: 'LOW', modelUsed: 'ResNet + CNN + LSTM', totalReadings: 22, hasConsult: false },
  { id: '8', date: '2026-03-07 15:45', duration: '25:00', avgStress: 76, peakStress: 95, risk: 'HIGH', modelUsed: 'ViT + Raw Spec + Mamba', totalReadings: 75, hasConsult: true },
];

function Reports(): React.ReactElement {
  const [reports, setReports] = useState<SessionReport[]>(demoReports);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>('all');

  const filtered = reports.filter((r) => {
    if (filter !== 'all' && r.risk !== filter) return false;
    if (search && !r.date.includes(search) && !r.modelUsed.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const getRiskColor = (risk: string): string => {
    switch (risk) {
      case 'LOW': return 'badge-green';
      case 'MODERATE': return 'badge-amber';
      case 'HIGH': return 'badge-red';
      default: return 'badge-cyan';
    }
  };

  const getStressColor = (stress: number): string => {
    if (stress < 40) return 'text-accent-green';
    if (stress < 70) return 'text-accent-amber';
    return 'text-accent-red';
  };

  return (
    <div className="page-container">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="text-text-secondary text-sm mt-1">View and analyze past session data</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sessions..."
              className="input-field pl-10 py-2 text-sm w-52"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="input-field py-2 text-sm w-36"
          >
            <option value="all">All Risks</option>
            <option value="LOW">Low</option>
            <option value="MODERATE">Moderate</option>
            <option value="HIGH">High</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((report, i) => (
          <motion.div
            key={report.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Link to={`/reports/${report.id}`} className="block glass-card-hover p-5 group">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-accent-cyan" />
                  <span className="text-sm font-medium">Session #{report.id}</span>
                </div>
                <span className={getRiskColor(report.risk)}>{report.risk}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <Calendar className="w-3 h-3" />
                  <span>{report.date.split(' ')[0]}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <Clock className="w-3 h-3" />
                  <span>{report.duration}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div>
                  <p className="text-xs text-text-muted">Avg Stress</p>
                  <p className={`font-mono font-bold ${getStressColor(report.avgStress)}`}>
                    {report.avgStress}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Peak</p>
                  <p className={`font-mono font-bold ${getStressColor(report.peakStress)}`}>
                    {report.peakStress}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Readings</p>
                  <p className="font-mono font-bold text-accent-cyan">{report.totalReadings}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-accent-green transition-colors" />
              </div>

              {report.hasConsult && (
                <div className="mt-2 text-xs text-accent-violet flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-violet" />
                  PHQ-9 / GAD-7 completed
                </div>
              )}
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default Reports;
