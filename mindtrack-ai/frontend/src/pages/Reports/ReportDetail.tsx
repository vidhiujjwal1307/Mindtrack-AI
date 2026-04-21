import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, FileText, Clock, Calendar, TrendingUp } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';

// Demo report data
const timelineData = Array.from({ length: 40 }, (_, i) => ({
  time: `${Math.floor(i * 0.5)}:${(i % 2) * 30 || '00'}`,
  stress: Math.round(30 + Math.sin(i * 0.3) * 25 + Math.random() * 15),
  anxiety: Math.round(25 + Math.cos(i * 0.4) * 20 + Math.random() * 10),
  stability: Math.round(70 - Math.sin(i * 0.3) * 15 + Math.random() * 10),
}));

const emotionBreakdown = [
  { emotion: 'Neutral', count: 15, color: '#8a94a6' },
  { emotion: 'Happy', count: 8, color: '#00e5a0' },
  { emotion: 'Tense', count: 7, color: '#ffb020' },
  { emotion: 'Anxious', count: 5, color: '#ff7a45' },
  { emotion: 'Sad', count: 3, color: '#00d4ff' },
  { emotion: 'Fear', count: 1, color: '#ff4f7b' },
  { emotion: 'Surprised', count: 1, color: '#9d6fff' },
];

const demoAlerts = [
  { time: '02:30', text: 'Stress spike detected (+28% in 30s)', severity: 'high' },
  { time: '05:15', text: 'Elevated anxiety markers sustained for 2+ minutes', severity: 'medium' },
  { time: '08:45', text: 'Micro-expression variance exceeded threshold', severity: 'low' },
  { time: '10:20', text: 'Voice tremor pattern detected', severity: 'medium' },
];

function ReportDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>();

  const handleExportPDF = (): void => {
    import('jspdf').then(({ jsPDF }) => {
      const doc = new jsPDF();
      doc.setFontSize(20);
      doc.text('MindTrack AI — Session Report', 20, 30);
      doc.setFontSize(12);
      doc.text(`Session ID: ${id}`, 20, 45);
      doc.text(`Date: 2026-03-14 14:32`, 20, 55);
      doc.text(`Duration: 12:45`, 20, 65);
      doc.text(`Average Stress: 42%`, 20, 75);
      doc.text(`Peak Stress: 78%`, 20, 85);
      doc.text(`Risk Level: MODERATE`, 20, 95);
      doc.text(`Total Readings: 38`, 20, 105);
      doc.text('', 20, 120);
      doc.text('Clinical Summary:', 20, 130);
      doc.setFontSize(10);
      doc.text(
        'Patient exhibited moderate stress levels throughout the session with periodic\n' +
        'spikes during discussion of work-related stressors. Voice analysis indicated\n' +
        'elevated tension markers. Facial expression analysis showed predominant\n' +
        'neutral affect with intermittent signs of anxiety. Temporal pattern analysis\n' +
        'suggests a cyclical stress response pattern. Consider follow-up assessment\n' +
        'in 2 weeks.',
        20, 140
      );
      doc.save(`mindtrack-report-${id}.pdf`);
    });
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link to="/reports" className="p-2 rounded-lg hover:bg-bg-hover transition-colors">
          <ArrowLeft className="w-5 h-5 text-text-secondary" />
        </Link>
        <div className="flex-1">
          <h1 className="page-title">Session Report #{id}</h1>
          <p className="text-text-secondary text-sm mt-1">Detailed analysis and clinical summary</p>
        </div>
        <button onClick={handleExportPDF} className="btn-secondary text-sm">
          <Download className="w-4 h-4" />
          Export PDF
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Date', value: '2026-03-14', icon: Calendar, color: 'text-accent-cyan' },
          { label: 'Duration', value: '12:45', icon: Clock, color: 'text-accent-green' },
          { label: 'Avg Stress', value: '42%', icon: TrendingUp, color: 'text-accent-amber' },
          { label: 'Peak Stress', value: '78%', icon: TrendingUp, color: 'text-accent-red' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card p-4"
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`w-4 h-4 ${stat.color}`} />
                <span className="text-xs text-text-muted">{stat.label}</span>
              </div>
              <p className={`font-mono text-xl font-bold ${stat.color}`}>{stat.value}</p>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Timeline Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 xl:col-span-2"
        >
          <h2 className="section-title mb-4">Stress Timeline</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData}>
                <defs>
                  <linearGradient id="reportStressGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff4f7b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#ff4f7b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
                <XAxis dataKey="time" tick={{ fill: '#5a6478', fontSize: 10 }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#5a6478', fontSize: 10 }} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: '#0d1a2d', border: '1px solid #1e2d45', borderRadius: '12px', fontSize: '12px', color: '#e8edf5' }}
                />
                <Area type="monotone" dataKey="stress" stroke="#ff4f7b" fill="url(#reportStressGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="anxiety" stroke="#ffb020" fill="transparent" strokeWidth={1.5} strokeDasharray="4 2" />
                <Area type="monotone" dataKey="stability" stroke="#00e5a0" fill="transparent" strokeWidth={1.5} strokeDasharray="4 2" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Emotion Breakdown */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-card p-6"
        >
          <h2 className="section-title mb-4">Emotion Breakdown</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={emotionBreakdown} layout="vertical">
                <XAxis type="number" tick={{ fill: '#5a6478', fontSize: 10 }} tickLine={false} />
                <YAxis dataKey="emotion" type="category" tick={{ fill: '#8a94a6', fontSize: 10 }} tickLine={false} width={70} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={12}>
                  {emotionBreakdown.map((entry, i) => (
                    <Cell key={`cell-${i}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Clinical Summary + Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mt-6">
        {/* Clinical Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass-card p-6"
        >
          <h2 className="section-title mb-3">AI Clinical Summary</h2>
          <div className="text-sm text-text-secondary leading-relaxed space-y-3">
            <p>
              Patient exhibited <span className="text-accent-amber font-medium">moderate stress levels</span> throughout 
              the session with periodic spikes during discussion of work-related stressors.
            </p>
            <p>
              Voice analysis indicated elevated tension markers with a mean frequency shift of +12Hz 
              from baseline. MFCC analysis showed patterns consistent with emotional arousal.
            </p>
            <p>
              Facial expression analysis showed predominant <span className="text-text-primary font-medium">neutral affect</span> (37.5%) 
              with intermittent signs of anxiety (12.5%). Micro-expression variance was within acceptable range.
            </p>
            <p>
              Temporal pattern analysis via Mamba SSM suggests a <span className="text-accent-cyan font-medium">cyclical stress response pattern</span>, 
              with stress levels correlating with specific discussion topics.
            </p>
            <p className="text-accent-green font-medium">
              Recommendation: Continue monitoring. Consider follow-up assessment in 2 weeks. 
              Practice box breathing technique 2x daily.
            </p>
          </div>
        </motion.div>

        {/* Session Alerts */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass-card p-6"
        >
          <h2 className="section-title mb-3">Session Alerts</h2>
          <div className="space-y-3">
            {demoAlerts.map((alert, i) => (
              <div
                key={i}
                className={`flex items-start gap-3 p-3 rounded-lg ${
                  alert.severity === 'high'
                    ? 'bg-accent-red/10 border border-accent-red/20'
                    : alert.severity === 'medium'
                      ? 'bg-accent-amber/10 border border-accent-amber/20'
                      : 'bg-accent-cyan/10 border border-accent-cyan/20'
                }`}
              >
                <span className="font-mono text-xs text-text-muted whitespace-nowrap">{alert.time}</span>
                <span className={`text-sm ${
                  alert.severity === 'high' ? 'text-accent-red' : alert.severity === 'medium' ? 'text-accent-amber' : 'text-accent-cyan'
                }`}>
                  {alert.text}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default ReportDetail;
